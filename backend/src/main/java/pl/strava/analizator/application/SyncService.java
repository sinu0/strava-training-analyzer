package pl.strava.analizator.application;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import pl.strava.analizator.domain.metrics.LapMetricsService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.vo.Lap;

@Service
public class SyncService {

    private static final Logger log = LoggerFactory.getLogger(SyncService.class);
    private static final int PER_PAGE = 200;

    private final AthleteProfileRepository profileRepository;
    private final ActivityRepository activityRepository;
    private final ActivityMetricRepository activityMetricRepository;
    private final DailyMetricsService dailyMetricsService;
    private final SyncDataSource syncDataSource;
    private final SyncStatusTracker statusTracker;
    private final LapMetricsService lapMetricsService;
    private final ActivityTrainingEffectRepository trainingEffectRepository;
    private final AutoSyncConfigPort autoSyncConfigPort;
    private final PersonalRecordService personalRecordService;
    private final ActivityImportPipeline pipeline;

    public SyncService(AthleteProfileRepository profileRepository,
                       ActivityRepository activityRepository,
                       ActivityMetricRepository activityMetricRepository,
                       DailyMetricsService dailyMetricsService,
                       SyncDataSource syncDataSource,
                       SyncStatusTracker statusTracker,
                       LapMetricsService lapMetricsService,
                       ActivityTrainingEffectRepository trainingEffectRepository,
                       AutoSyncConfigPort autoSyncConfigPort,
                       PersonalRecordService personalRecordService,
                       ActivityImportPipeline pipeline) {
        this.profileRepository = profileRepository;
        this.activityRepository = activityRepository;
        this.activityMetricRepository = activityMetricRepository;
        this.dailyMetricsService = dailyMetricsService;
        this.syncDataSource = syncDataSource;
        this.statusTracker = statusTracker;
        this.lapMetricsService = lapMetricsService;
        this.trainingEffectRepository = trainingEffectRepository;
        this.autoSyncConfigPort = autoSyncConfigPort;
        this.personalRecordService = personalRecordService;
        this.pipeline = pipeline;
    }

    private static final int RECENT_LOOKBACK_DAYS = 7;
    private volatile Instant lastAutoSyncCheckAt;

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
        int page = 1;

        try {
            while (true) {
                progress.onStage(SyncStage.FETCH_SUMMARY);
                List<Activity> activities = syncDataSource.fetchActivitiesPage(profile, page, null);
                if (activities.isEmpty()) {
                    break;
                }

                for (Activity activity : activities) {
                    try {
                        boolean imported = importActivity(profile, activity, progress);
                        if (imported) {
                            totalImported++;
                        } else {
                            totalSkipped++;
                        }
                    } catch (RateLimitException | TransientSourceException e) {
                        throw e;
                    } catch (Exception e) {
                        log.error("Error importing activity {}: {}", activity.getExternalId(), e.getMessage());
                        totalSkipped++;
                    }
                }

                if (activities.size() < PER_PAGE) {
                    break;
                }
                page++;
            }
        } catch (RateLimitException e) {
            log.warn("Full sync paused due to rate limit at page {} ({} imported, {} skipped). Resets at {}",
                    page, totalImported, totalSkipped, e.getResetsAt());
            recalculateDailyMetricsIfChanged(totalImported);
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalImported, totalSkipped, e.getResetsAt()));
        } catch (Exception e) {
            log.error("Sync failed at page {}: {}", page, e.getMessage());
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalImported, totalSkipped, null));
            throw e;
        }

        updateDerivedDataIfChanged(totalImported, progress);
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalImported, totalSkipped, null));
        log.info("Full sync completed: {} imported, {} skipped", totalImported, totalSkipped);
        return completed;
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
        OffsetDateTime latestActivity = activityRepository.findLatestStartedAtBySource("strava").orElse(null);
        // look a week back: a ride that failed earlier is retried; complete rides are skipped without API calls
        long afterEpoch = latestActivity != null
                ? latestActivity.minusDays(RECENT_LOOKBACK_DAYS).toEpochSecond()
                : thirtyDaysAgo.toEpochSecond();

        int totalImported = 0;
        int totalSkipped = 0;

        try {
            progress.onStage(SyncStage.FETCH_SUMMARY);
            List<Activity> activities = syncDataSource.fetchActivitiesPage(profile, 1, afterEpoch);
            for (Activity activity : activities) {
                try {
                    boolean imported = importActivity(profile, activity, progress);
                    if (imported) {
                        totalImported++;
                    } else {
                        totalSkipped++;
                    }
                } catch (RateLimitException | TransientSourceException e) {
                    throw e;
                } catch (Exception e) {
                    log.error("Error importing recent activity {}: {}", activity.getExternalId(), e.getMessage());
                    totalSkipped++;
                }
            }
        } catch (RateLimitException e) {
            log.warn("Recent sync paused due to rate limit ({} imported, {} skipped). Resets at {}",
                    totalImported, totalSkipped, e.getResetsAt());
            recalculateDailyMetricsIfChanged(totalImported);
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalImported, totalSkipped, e.getResetsAt()));
        } catch (Exception e) {
            log.error("Recent sync failed: {}", e.getMessage());
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalImported, totalSkipped, null));
            throw e;
        }

        updateDerivedDataIfChanged(totalImported, progress);
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalImported, totalSkipped, null));
        log.info("Recent sync completed: {} imported, {} skipped", totalImported, totalSkipped);
        return completed;
    }

    private boolean importActivity(AthleteProfile profile, Activity summaryActivity,
                                   SyncProgressListener progress) {
        boolean exists = activityRepository.existsByExternalIdAndSource(
                summaryActivity.getExternalId(), "strava");
        Activity existing = exists
                ? activityRepository.findByExternalIdAndSource(summaryActivity.getExternalId(), "strava")
                        .orElse(null)
                : null;

        if (exists && existing == null) {
            log.warn("Activity {} exists but could not be loaded; leaving it for a repair job",
                    summaryActivity.getExternalId());
            return false;
        }

        if (existing != null && ActivityImportPipeline.hasFullData(existing) && hasDerivedData(existing)) {
            log.debug("Activity {} is complete, skipping", summaryActivity.getExternalId());
            return false;
        }

        if (existing == null || !ActivityImportPipeline.hasFullData(existing)) {
            progress.onStage(SyncStage.FETCH_DETAIL);
            Activity fullActivity = syncDataSource.fetchActivityWithStreams(
                    profile, summaryActivity.getExternalId());
            List<Lap> enrichedLaps = lapMetricsService.enrichLaps(fullActivity, profile.getFtpWatts());
            Instant now = Instant.now();
            progress.onStage(SyncStage.STORE_ACTIVITY);
            Activity saved = activityRepository.save(fullActivity.toBuilder()
                    .id(existing != null ? existing.getId() : null)
                    .source("strava")
                    .laps(enrichedLaps)
                    .createdAt(existing != null ? existing.getCreatedAt() : now)
                    .updatedAt(now)
                    .build());

            pipeline.run(saved, fullActivity, profile, ActivityImportPipeline.AFTER_FETCH, progress);
            return true;
        }

        pipeline.run(existing, null, profile, ActivityImportPipeline.DERIVED_ONLY, progress);
        return true;
    }

    private boolean hasDerivedData(Activity activity) {
        if (activity.getId() == null) {
            return false;
        }
        try {
            return !activityMetricRepository.findAllByActivityId(activity.getId()).isEmpty()
                    && trainingEffectRepository.findByActivityId(activity.getId()).isPresent();
        } catch (Exception e) {
            log.debug("Could not verify derived data for activity {}: {}", activity.getExternalId(), e.getMessage());
            return false;
        }
    }

    private AthleteProfile getProfile() {
        return profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found. Connect Strava first."));
    }

    private void updateDerivedDataIfChanged(int imported, SyncProgressListener progress) {
        if (imported <= 0) {
            log.debug("Skipping derived-data rebuild: import did not change any activities");
            return;
        }
        progress.onStage(SyncStage.UPDATE_DAILY);
        recalculateDailyMetrics();
        progress.onStage(SyncStage.DERIVE_INSIGHTS);
        detectPersonalRecords();
    }

    private void recalculateDailyMetricsIfChanged(int imported) {
        if (imported > 0) {
            recalculateDailyMetrics();
        }
    }

    private void recalculateDailyMetrics() {
        try {
            dailyMetricsService.recalculateAll();
        } catch (Exception e) {
            log.warn("Failed to recalculate daily metrics: {}", e.getMessage());
        }
    }

    public void recalculateAllActivityMetrics() {
        AthleteProfile profile = getProfile();
        List<Activity> activities = activityRepository.findAll();
        log.info("Recalculating activity metrics for {} activities", activities.size());
        int success = 0;
        for (Activity activity : activities) {
            // the training effect is derived from the same streams and profile, so it must follow too
            if (pipeline.run(activity, null, profile, ActivityImportPipeline.METRICS_AND_EFFECT, stage -> { })) {
                success++;
            }
        }
        log.info("Recalculated activity metrics: {}/{} succeeded", success, activities.size());
    }

    public NewActivitiesCheck checkForNewActivities() {
        AthleteProfile profile = getProfile();
        OffsetDateTime latestActivity = activityRepository.findLatestStartedAtBySource("strava").orElse(null);
        long afterEpoch = latestActivity != null ? latestActivity.toEpochSecond() : 0;

        int count = 0;
        try {
            count = syncDataSource.countNewActivities(profile, afterEpoch);
        } catch (RateLimitException e) {
            log.warn("Check for new activities hit rate limit, resets at {}", e.getResetsAt());
        } catch (Exception e) {
            log.warn("Failed to check for new activities: {}", e.getMessage());
        }

        return new NewActivitiesCheck(count > 0, count, latestActivity != null ? latestActivity.toInstant() : null);
    }

    /**
     * Auto-sync check, deliberately not synchronized: it must not wait behind a running import.
     * The scheduler queues a RECENT import job when this returns true.
     */
    public boolean newActivitiesDue() {
        SyncStatus current = getLastSyncStatus();
        Instant now = Instant.now();
        if ("in_progress".equals(current.status())) {
            log.debug("Skipping auto-sync: current status is in_progress");
            return false;
        }
        if ("rate_limited".equals(current.status())
                && current.rateLimitResetsAt() != null
                && now.isBefore(current.rateLimitResetsAt())) {
            log.debug("Skipping auto-sync: Strava rate limit resets at {}", current.rateLimitResetsAt());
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

            OffsetDateTime latestActivity = activityRepository.findLatestStartedAtBySource("strava").orElse(null);
            if (latestActivity == null) {
                log.debug("Skipping auto-sync: no activities in DB yet, use manual sync first");
                return false;
            }

            int count = syncDataSource.countNewActivities(profile, latestActivity.toEpochSecond());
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
            personalRecordService.detectNewRecords();
        } catch (Exception e) {
            log.warn("Personal record detection failed (non-critical): {}", e.getMessage());
        }
    }

    public record SyncStatus(String status, Instant lastSyncAt, int imported, int skipped, Instant rateLimitResetsAt) {}
    public record NewActivitiesCheck(boolean hasNew, int count, Instant lastSyncedAt) {}
    public record AutoSyncConfig(int intervalMinutes) {}

    public enum SyncStage {
        FETCH_SUMMARY,
        FETCH_DETAIL,
        REFRESH_PROVENANCE,
        REFRESH_METADATA,
        STORE_ACTIVITY,
        CALCULATE_METRICS,
        UPDATE_DAILY,
        DERIVE_INSIGHTS,
        COMPLETE
    }

    @FunctionalInterface
    public interface SyncProgressListener {
        void onStage(SyncStage stage);
    }
}
