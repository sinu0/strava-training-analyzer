package pl.strava.analizator.application;

import pl.strava.analizator.records.application.PersonalRecordService;
import pl.strava.analizator.domain.model.ActivitySource;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.domain.metrics.LapMetricsService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.vo.Lap;

/**
 * Strava imports: full and recent sync, the new-activity check, auto-sync polling and its interval.
 * Each stored activity goes through {@link ActivityImportPipeline}; repairs live in {@link StravaRepairService}.
 */
@Service
@RequiredArgsConstructor
public class StravaSyncService {

    private static final Logger log = LoggerFactory.getLogger(StravaSyncService.class);
    private static final int PER_PAGE = 200;

    private final AthleteProfileRepository profileRepository;
    private final ActivityRepository activityRepository;
    private final DailyMetricsService dailyMetricsService;
    private final SyncDataSource syncDataSource;
    private final SyncStatusTracker statusTracker;
    private final LapMetricsService lapMetricsService;
    private final AutoSyncConfigPort autoSyncConfigPort;
    private final PersonalRecordService personalRecordService;
    private final ActivityImportPipeline pipeline;
    private final FtpHistoryService ftpHistory;

    private static final int RECENT_LOOKBACK_DAYS = 7;
    /** One ride whose detail keeps failing is that ride's failure; this many in a row means Strava is down. */
    private static final int MAX_CONSECUTIVE_TRANSIENT = 3;
    /** A ride changed sport or indoor status during this run: its records may no longer count (runs hold the run lock). */
    private boolean recordsNeedRebuild;
    private volatile Instant lastAutoSyncCheckAt;
    /** Every page load asks for new rides and Strava's daily limit is small: an answer this fresh is used again. */
    private static final java.time.Duration CHECK_REUSE = java.time.Duration.ofMinutes(5);
    private volatile StravaCheck lastCheck;

    /** A ride with a broken clock (future start) must not push the sync anchor past now. */
    private static OffsetDateTime anchor(OffsetDateTime latest) {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        return latest != null && latest.isAfter(now) ? now : latest;
    }

    public SyncStatus getLastSyncStatus() {
        return statusTracker.current();
    }

    public SyncStatus syncFull() {
        return syncFull(stage -> { });
    }

    public SyncStatus syncFull(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doSyncFull(progress);
        }
    }

    private SyncStatus doSyncFull(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        log.info("Starting full Strava sync for athlete {}", profile.getStravaAthleteId());

        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));

        int totalImported = 0;
        int totalSkipped = 0;
        int totalFailed = 0;
        int consecutiveTransient = 0;
        int page = 1;
        Set<String> listed = new HashSet<>();

        try {
            while (true) {
                progress.onStage(SyncStage.FETCH_SUMMARY);
                List<Activity> activities = syncDataSource.fetchActivitiesPage(profile, page, null);
                if (activities.isEmpty()) {
                    break;
                }

                activities.forEach(a -> listed.add(a.getExternalId()));
                for (Activity activity : activities) {
                    try {
                        boolean imported = importActivity(profile, activity, progress);
                        if (imported) {
                            totalImported++;
                        } else {
                            totalSkipped++;
                        }
                        consecutiveTransient = 0;
                    } catch (RateLimitException e) {
                        throw e;
                    } catch (TransientSourceException e) {
                        if (++consecutiveTransient >= MAX_CONSECUTIVE_TRANSIENT) throw e;
                        log.warn("Activity {} not imported, Strava error: {}", activity.getExternalId(), e.getMessage());
                        totalFailed++;
                    } catch (Exception e) {
                        log.error("Error importing activity {}: {}", activity.getExternalId(), e.getMessage());
                        totalFailed++;
                    }
                }

                if (activities.size() < PER_PAGE) {
                    break;
                }
                page++;
            }
        } catch (RateLimitException e) {
            log.warn("Full sync paused due to rate limit at page {} ({} imported, {} skipped). Resets at {}",
                    page, totalImported, totalSkipped, e.getResetsAt(), totalFailed);
            recalculateDailyMetricsIfChanged(totalImported + totalFailed, totalSkipped);
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalImported, totalSkipped, e.getResetsAt(), totalFailed));
        } catch (Exception e) {
            log.error("Sync failed at page {}: {}", page, e.getMessage());
            rebuildAfterAbort(totalImported);
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalImported, totalSkipped, null, totalFailed));
            throw e;
        }

        // reached only after every page was listed without error (rate limit and failures return or throw above)
        int flagChanges = reconcileDeletedOnSource(listed);
        updateDerivedDataIfChanged(totalImported + totalFailed + flagChanges, totalSkipped, progress);
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalImported, totalSkipped, null, totalFailed));
        log.info("Full sync completed: {} imported, {} skipped, {} failed", totalImported, totalSkipped, totalFailed);
        return completed;
    }

    /** Flags stored Strava rides missing from a complete listing and clears the flag of those that are back. */
    private int reconcileDeletedOnSource(Set<String> listed) {
        List<String> stored = activityRepository.findExternalIdsBySource(ActivitySource.STRAVA);
        List<String> missing = stored.stream().filter(id -> !listed.contains(id)).toList();
        int changes = activityRepository.clearDeletedOnSource(ActivitySource.STRAVA, listed);
        if (listed.size() * 2 < stored.size()) {
            log.warn("Strava listed {} rides but {} are stored; not flagging deleted rides", listed.size(), stored.size());
        } else {
            if (!missing.isEmpty()) {
                log.info("{} Strava rides are gone from Strava, hiding them", missing.size());
            }
            changes += activityRepository.markDeletedOnSource(ActivitySource.STRAVA, missing);
        }
        if (changes > 0) {
            recordsNeedRebuild = true; // records held by a hidden ride must go, those of a returning one come back
            pipeline.visibilityChanged();
        }
        return changes;
    }

    public SyncStatus syncRecent() {
        return syncRecent(stage -> { });
    }

    public SyncStatus syncRecent(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doSyncRecent(progress);
        }
    }

    private SyncStatus doSyncRecent(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        log.info("Starting recent Strava sync for athlete {}", profile.getStravaAthleteId());

        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));

        OffsetDateTime thirtyDaysAgo = OffsetDateTime.now(ZoneOffset.UTC).minusDays(30);
        OffsetDateTime latestActivity = anchor(activityRepository.findLatestStartedAtBySource(ActivitySource.STRAVA).orElse(null));
        // look a week back: a ride that failed earlier is retried; complete rides are skipped without API calls
        long afterEpoch = latestActivity != null
                ? latestActivity.minusDays(RECENT_LOOKBACK_DAYS).toEpochSecond()
                : thirtyDaysAgo.toEpochSecond();

        int totalImported = 0;
        int totalSkipped = 0;
        int totalFailed = 0;

        try {
            progress.onStage(SyncStage.FETCH_SUMMARY);
            List<Activity> activities = syncDataSource.fetchActivitiesPage(profile, 1, afterEpoch);
            int consecutiveTransient = 0;
            for (Activity activity : activities) {
                try {
                    boolean imported = importActivity(profile, activity, progress);
                    if (imported) {
                        totalImported++;
                    } else {
                        totalSkipped++;
                    }
                    consecutiveTransient = 0;
                } catch (RateLimitException e) {
                    throw e;
                } catch (TransientSourceException e) {
                    if (++consecutiveTransient >= MAX_CONSECUTIVE_TRANSIENT) throw e;
                    log.warn("Recent activity {} not imported, Strava error: {}", activity.getExternalId(), e.getMessage());
                    totalFailed++;
                } catch (Exception e) {
                    log.error("Error importing recent activity {}: {}", activity.getExternalId(), e.getMessage());
                    totalFailed++;
                }
            }
        } catch (RateLimitException e) {
            log.warn("Recent sync paused due to rate limit ({} imported, {} skipped). Resets at {}",
                    totalImported, totalSkipped, e.getResetsAt(), totalFailed);
            recalculateDailyMetricsIfChanged(totalImported + totalFailed, totalSkipped);
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalImported, totalSkipped, e.getResetsAt(), totalFailed));
        } catch (Exception e) {
            log.error("Recent sync failed: {}", e.getMessage());
            rebuildAfterAbort(totalImported);
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalImported, totalSkipped, null, totalFailed));
            throw e;
        }

        updateDerivedDataIfChanged(totalImported + totalFailed, totalSkipped, progress);
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalImported, totalSkipped, null, totalFailed));
        log.info("Recent sync completed: {} imported, {} skipped, {} failed", totalImported, totalSkipped, totalFailed);
        return completed;
    }

    private boolean importActivity(AthleteProfile profile, Activity summaryActivity,
                                   SyncProgressListener progress) {
        String externalId = summaryActivity.getExternalId();
        ActivityRepository.SyncedRide stored = activityRepository.findSyncedRide(externalId, ActivitySource.STRAVA)
                .orElse(null);
        // a hidden ride is back on Strava: show it again before anything saves it (the entity cannot see it hidden)
        boolean unhidden = stored != null && stored.hidden()
                && activityRepository.clearDeletedOnSource(ActivitySource.STRAVA, List.of(externalId)) > 0;
        if (unhidden) {
            recordsNeedRebuild = true;
            pipeline.visibilityChanged();
        }

        // a processed ride is not fetched again, even without streams (manual entry, 4xx on /streams): those cost
        // 3 calls on every run and kept a FULL sync from finishing; stream repair is resyncStreams' job
        if (stored != null && stored.processed()) {
            return applyStravaEdits(profile, stored.ride(), summaryActivity, progress) || unhidden;
        }

        profile = ftpHistory.profileOn(profile, summaryActivity); // ride metrics use the FTP valid on the ride's date
        Activity existing = stored != null
                ? activityRepository.findByExternalIdAndSource(externalId, ActivitySource.STRAVA).orElse(null)
                : null;
        if (stored != null && existing == null) {
            log.warn("Activity {} exists but could not be loaded; leaving it for a repair job", externalId);
            return false;
        }

        if (existing == null || !ActivityImportPipeline.hasFullData(existing)) {
            progress.onStage(SyncStage.FETCH_DETAIL);
            Activity fullActivity = syncDataSource.fetchActivityWithStreams(
                    profile, summaryActivity.getExternalId()).keepingStreamsOf(existing);
            List<Lap> enrichedLaps = lapMetricsService.enrichLaps(fullActivity, profile.getFtpWatts());
            Instant now = Instant.now();
            progress.onStage(SyncStage.STORE_ACTIVITY);
            Activity saved = activityRepository.save(fullActivity.toBuilder()
                    .id(existing != null ? existing.getId() : null)
                    .source(ActivitySource.STRAVA)
                    .laps(enrichedLaps)
                    .createdAt(existing != null ? existing.getCreatedAt() : now)
                    .updatedAt(now)
                    .build());

            requirePipelineSuccess(pipeline.run(saved, fullActivity, profile, ActivityImportPipeline.AFTER_FETCH, progress),
                    summaryActivity);
            return true;
        }

        requirePipelineSuccess(pipeline.run(existing, null, profile, ActivityImportPipeline.DERIVED_ONLY, progress),
                summaryActivity);
        return true;
    }

    /**
     * A processed ride edited on Strava (renamed, sport changed, marked as trainer or commute) takes the list
     * summary's values without extra API calls; a change of sport or indoor status also redoes what depends on it.
     * Returns whether the ride changed.
     */
    private boolean applyStravaEdits(AthleteProfile profile, Activity stored, Activity summary,
                                     SyncProgressListener progress) {
        Activity edited = withStravaEdits(stored, summary);
        boolean kindChanged = !java.util.Objects.equals(edited.getSportType(), stored.getSportType())
                || edited.isIndoor() != stored.isIndoor();
        if (!kindChanged && java.util.Objects.equals(edited.getName(), stored.getName())
                && java.util.Objects.equals(edited.getStravaSportType(), stored.getStravaSportType())
                && java.util.Objects.equals(edited.getTrainer(), stored.getTrainer())
                && java.util.Objects.equals(edited.getCommute(), stored.getCommute())) {
            log.debug("Activity {} is processed, skipping", summary.getExternalId());
            return false;
        }
        log.info("Activity {} was edited on Strava, updating it", summary.getExternalId());
        // stored is the light sync view: the save needs the whole ride
        Activity full = activityRepository.findByExternalIdAndSource(summary.getExternalId(), ActivitySource.STRAVA)
                .orElseThrow(() -> new IllegalStateException("Activity " + summary.getExternalId() + " vanished"));
        Activity saved = activityRepository.save(withStravaEdits(full, summary).toBuilder().updatedAt(Instant.now()).build());
        if (kindChanged) {
            // shortcut: elevation gain stays as imported (a ride turned trainer keeps its barometric gain) until a stream resync
            recordsNeedRebuild = true;
            requirePipelineSuccess(pipeline.run(saved, null, ftpHistory.profileOn(profile, summary),
                    Set.of(ActivityImportPipeline.Step.HEATMAP,
                    ActivityImportPipeline.Step.ROUTE_MATCH, // a run turned ride joins its route group
                    ActivityImportPipeline.Step.METRICS, ActivityImportPipeline.Step.TRAINING_EFFECT), progress), summary);
        }
        return true;
    }

    private static Activity withStravaEdits(Activity existing, Activity summary) {
        return existing.toBuilder()
                .name(summary.getName() != null ? summary.getName() : existing.getName())
                .sportType(summary.getSportType() != null ? summary.getSportType() : existing.getSportType())
                .stravaSportType(summary.getStravaSportType() != null ? summary.getStravaSportType() : existing.getStravaSportType())
                .trainer(summary.getTrainer() != null ? summary.getTrainer() : existing.getTrainer())
                .commute(summary.getCommute() != null ? summary.getCommute() : existing.getCommute())
                .build();
    }

    /** A failed pipeline must not count as imported; the caller counts the exception as failed. */
    private void requirePipelineSuccess(boolean ok, Activity activity) {
        if (!ok) {
            throw new IllegalStateException("Pipeline failed for activity " + activity.getExternalId());
        }
    }

    private AthleteProfile getProfile() {
        return profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found. Connect Strava first."));
    }

    /** {@code imported} also counts failed rides: one may fail in a pipeline step after it was stored. */
    private void updateDerivedDataIfChanged(int imported, int skipped, SyncProgressListener progress) {
        if (imported <= 0) {
            log.debug("Skipping derived-data rebuild: import did not change any activities");
            return;
        }
        progress.onStage(SyncStage.UPDATE_DAILY);
        recalculateDailyMetrics(imported, skipped);
        progress.onStage(SyncStage.DERIVE_INSIGHTS);
        detectPersonalRecords();
    }

    /** Rides stored before the run broke off are skipped as processed by the retry, so the PMC must take them in now. */
    private void rebuildAfterAbort(int imported) {
        if (imported <= 0) return;
        try {
            dailyMetricsService.recalculateAll();
        } catch (RuntimeException rebuild) {
            log.error("Failed to recalculate daily metrics after an aborted sync: {}", rebuild.getMessage());
        }
    }

    private void recalculateDailyMetricsIfChanged(int imported, int skipped) {
        if (imported > 0) {
            recalculateDailyMetrics(imported, skipped);
        }
    }

    /** A stale PMC must not pass for a finished run: the failure is recorded with the counts so far and rethrown. */
    private void recalculateDailyMetrics(int changed, int skipped) {
        try {
            dailyMetricsService.recalculateAll();
        } catch (RuntimeException e) {
            log.error("Failed to recalculate daily metrics: {}", e.getMessage());
            statusTracker.update(new SyncStatus("failed", Instant.now(), changed, skipped, null));
            throw new DailyMetricsRebuildException(e);
        }
    }

    public NewActivitiesCheck checkForNewActivities() {
        AthleteProfile profile = getProfile();
        OffsetDateTime latestActivity = anchor(activityRepository.findLatestStartedAtBySource(ActivitySource.STRAVA).orElse(null));
        long afterEpoch = latestActivity != null ? latestActivity.toEpochSecond() : 0;

        StravaCheck check = lastCheck;
        if (check != null && check.afterEpoch() != afterEpoch) {
            check = null; // rides were imported since: its count no longer holds
        }
        String failure = null;
        if (check == null || check.at().isBefore(Instant.now().minus(CHECK_REUSE))) {
            try {
                check = askStrava(profile, afterEpoch);
            } catch (RateLimitException e) {
                failure = "RATE_LIMITED";
                log.warn("Check for new activities hit rate limit, resets at {}", e.getResetsAt());
            } catch (Exception e) {
                failure = "UNAVAILABLE";
                log.warn("Failed to check for new activities: {}", e.getMessage());
            }
        }

        int count = check != null ? check.count() : 0;
        return new NewActivitiesCheck(count > 0, count, latestActivity != null ? latestActivity.toInstant() : null,
                check != null ? check.at() : null, failure);
    }

    private StravaCheck askStrava(AthleteProfile profile, long afterEpoch) {
        StravaCheck check = new StravaCheck(afterEpoch, syncDataSource.countNewActivities(profile, afterEpoch), Instant.now());
        lastCheck = check;
        return check;
    }

    /**
     * Auto-sync check, deliberately not synchronized: it must not wait behind a running import.
     * The scheduler queues a RECENT import job when this returns true.
     */
    public boolean newActivitiesDue() {
        SyncStatus current = getLastSyncStatus();
        Instant now = Instant.now();
        if ("in_progress".equals(current.getStatus())) {
            log.debug("Skipping auto-sync: current status is in_progress");
            return false;
        }
        if ("rate_limited".equals(current.getStatus())
                && current.getRateLimitResetsAt() != null
                && now.isBefore(current.getRateLimitResetsAt())) {
            log.debug("Skipping auto-sync: Strava rate limit resets at {}", current.getRateLimitResetsAt());
            return false;
        }

        int intervalMinutes = Math.max(1, autoSyncConfigPort.getIntervalMinutes());
        if (lastAutoSyncCheckAt != null
                && now.isBefore(lastAutoSyncCheckAt.plusSeconds(intervalMinutes * 60L))) {
            log.debug("Skipping auto-sync poll: configured interval is {} minutes", intervalMinutes);
            return false;
        }
        lastAutoSyncCheckAt = now;

        try {
            AthleteProfile profile = profileRepository.findFirst().orElse(null);
            if (profile == null) {
                log.debug("Skipping auto-sync: no athlete profile");
                return false;
            }

            OffsetDateTime latestActivity = anchor(activityRepository.findLatestStartedAtBySource(ActivitySource.STRAVA).orElse(null));
            if (latestActivity == null) {
                log.debug("Skipping auto-sync: no activities in DB yet, use manual sync first");
                return false;
            }

            int count = askStrava(profile, latestActivity.toEpochSecond()).count();
            if (count == 0) {
                log.debug("Auto-sync: no new activities found");
                return false;
            }

            log.info("Auto-sync: {} new activities found, queueing a RECENT import", count);
            return true;
        } catch (RateLimitException e) {
            log.warn("Auto-sync hit rate limit, resets at {}", e.getResetsAt());
            return false;
        } catch (Exception e) {
            log.warn("Auto-sync failed: {}", e.getMessage());
            return false;
        }
    }

    public AutoSyncConfig getAutoSyncConfig() {
        return new AutoSyncConfig(autoSyncConfigPort.getIntervalMinutes());
    }

    public AutoSyncConfig updateAutoSyncConfig(int intervalMinutes) {
        autoSyncConfigPort.setIntervalMinutes(intervalMinutes);
        lastAutoSyncCheckAt = null;
        return new AutoSyncConfig(intervalMinutes);
    }

    private void detectPersonalRecords() {
        try {
            if (recordsNeedRebuild) {
                // records only ever grow; one held by a ride that became a walk or a trainer ride must go
                personalRecordService.rebuildRecords();
                recordsNeedRebuild = false;
            } else {
                personalRecordService.detectNewRecords();
            }
        } catch (Exception e) {
            log.warn("Personal record detection failed (non-critical): {}", e.getMessage());
        }
    }

    /** {@code checkedAt}: Strava's last answer; {@code failure} (RATE_LIMITED, UNAVAILABLE): it could not be asked now. */
    public record NewActivitiesCheck(boolean hasNew, int count, Instant lastSyncedAt, Instant checkedAt, String failure) {}

    private record StravaCheck(long afterEpoch, int count, Instant at) {}
    public record AutoSyncConfig(int intervalMinutes) {}
}
