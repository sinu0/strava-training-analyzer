package pl.strava.analizator.application;

import pl.strava.analizator.domain.model.ActivitySource;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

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
 * Repairs of activities that are already stored: photos, streams, power provenance and metadata
 * fetched again from Strava. Each run shares the sync status and lock with {@link StravaSyncService}.
 */
@Service
@RequiredArgsConstructor
public class StravaRepairService {

    private static final Logger log = LoggerFactory.getLogger(StravaRepairService.class);

    private final AthleteProfileRepository profileRepository;
    private final ActivityRepository activityRepository;
    private final SyncDataSource syncDataSource;
    private final LapMetricsService lapMetricsService;
    private final DailyMetricsService dailyMetricsService;
    private final SyncStatusTracker statusTracker;
    private final ActivityImportPipeline pipeline;
    private final pl.strava.analizator.quality.application.SensorQualityService sensorQualityService;
    private final FtpHistoryService ftpHistory;

    public SyncStatus syncActivityPhotos(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doSyncActivityPhotos(progress);
        }
    }

    private SyncStatus doSyncActivityPhotos(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        progress.onStage(SyncStage.REFRESH_PHOTOS);
        log.info("Starting Strava photo sync for athlete {}", profile.getStravaAthleteId());

        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));

        int totalUpdated = 0;
        int totalSkipped = 0;

        try {
            Iterable<Activity> activities = stravaActivities();
            for (Activity activity : activities) {
                String externalId = activity.getExternalId();
                if (externalId == null || externalId.isBlank()) {
                    totalSkipped++;
                    continue;
                }

                if (activity.getPhotoUrls() != null) {
                    totalSkipped++;
                    continue;
                }

                List<String> photoUrls = syncDataSource.fetchActivityPhotoUrls(profile, externalId);
                activityRepository.save(copyActivityWithPhotoUrls(activity, photoUrls));
                totalUpdated++;
            }
        } catch (RateLimitException e) {
            log.warn("Photo sync paused due to rate limit ({} updated, {} skipped). Resets at {}",
                    totalUpdated, totalSkipped, e.getResetsAt());
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalUpdated, totalSkipped, e.getResetsAt()));
        } catch (Exception e) {
            log.error("Photo sync failed: {}", e.getMessage());
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalUpdated, totalSkipped, null));
            throw e;
        }

        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalUpdated, totalSkipped, null));
        log.info("Photo sync completed: {} updated, {} skipped", totalUpdated, totalSkipped);
        return completed;
    }

    private Activity copyActivityWithPhotoUrls(Activity activity, List<String> photoUrls) {
        return activity.toBuilder()
                .photoUrls(photoUrls != null ? List.copyOf(photoUrls) : List.of())
                .updatedAt(Instant.now())
                .build();
    }

    /**
     * Re-sync streams (GPS, distance, velocity), laps, and elevation for existing activities.
     * Respects Strava rate limits.
     */
    public SyncStatus resyncStreams(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doResyncStreams(progress);
        }
    }

    private SyncStatus doResyncStreams(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        progress.onStage(SyncStage.REFRESH_STREAMS);
        log.info("Starting stream re-sync for athlete {}", profile.getStravaAthleteId());

        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));

        int totalUpdated = 0;
        int totalSkipped = 0;
        int totalFailed = 0;

        try {
            Iterable<Activity> activities = stravaActivities();
            for (Activity activity : activities) {
                if (ActivityImportPipeline.hasFullData(activity)) {
                    totalSkipped++;
                    continue;
                }

                String externalId = activity.getExternalId();
                if (externalId == null || externalId.isBlank()) {
                    totalSkipped++;
                    continue;
                }

                try {
                    Activity fresh = syncDataSource.fetchActivityWithStreams(profile, externalId);
                    List<Lap> enrichedLaps =
                            lapMetricsService.enrichLaps(fresh, ftpHistory.profileOn(profile, activity).getFtpWatts());
                    // an empty fetch (manual entry, 4xx on /streams) must not wipe streams already stored
                    Activity updated = activity.toBuilder()
                            .latStream(keep(fresh.getLatStream(), activity.getLatStream()))
                            .lngStream(keep(fresh.getLngStream(), activity.getLngStream()))
                            .distanceStream(keep(fresh.getDistanceStream(), activity.getDistanceStream()))
                            .velocityStream(keep(fresh.getVelocityStream(), activity.getVelocityStream()))
                            .powerStream(keep(fresh.getPowerStream(), activity.getPowerStream()))
                            .heartrateStream(keep(fresh.getHeartrateStream(), activity.getHeartrateStream()))
                            .cadenceStream(keep(fresh.getCadenceStream(), activity.getCadenceStream()))
                            .altitudeStream(keep(fresh.getAltitudeStream(), activity.getAltitudeStream()))
                            .timeStream(keep(fresh.getTimeStream(), activity.getTimeStream()))
                            .laps(enrichedLaps)
                            .elevationGainM(fresh.getElevationGainM())
                            .elevationLossM(fresh.getElevationLossM())
                            .summaryPolyline(fresh.getSummaryPolyline())
                            .updatedAt(Instant.now())
                            .build();
                    activityRepository.save(updated);
                    try {
                        sensorQualityService.reassess(updated);
                    } catch (RuntimeException e) {
                        log.warn("Sensor quality of resynced activity {} not reassessed: {}", activity.getId(), e.getMessage());
                    }
                    // the stored metrics came from the summary alone; with streams they must be recomputed
                    pipeline.run(updated, fresh, ftpHistory.profileOn(profile, updated), Set.of(ActivityImportPipeline.Step.HEATMAP, ActivityImportPipeline.Step.METRICS,
                            ActivityImportPipeline.Step.TRAINING_EFFECT, ActivityImportPipeline.Step.DATA_QUALITY), stage -> { });
                    totalUpdated++;
                    log.debug("Updated streams and elevation for activity {}", externalId);
                } catch (RateLimitException e) {
                    throw e;
                } catch (Exception e) {
                    log.warn("Failed to re-sync streams for activity {}: {}", externalId, e.getMessage());
                    totalFailed++;
                }
            }
        } catch (RateLimitException e) {
            log.warn("Stream re-sync paused due to rate limit ({} updated, {} skipped). Resets at {}",
                    totalUpdated, totalSkipped, e.getResetsAt());
            recalculateDailyMetricsIfChanged(totalUpdated, totalSkipped);
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalUpdated, totalSkipped, e.getResetsAt(), totalFailed));
        } catch (Exception e) {
            log.error("Stream re-sync failed: {}", e.getMessage());
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
            throw e;
        }

        if (totalUpdated > 0) {
            progress.onStage(SyncStage.UPDATE_DAILY);
            recalculateDailyMetrics(totalUpdated, totalSkipped);
        }
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
        log.info("Stream re-sync completed: {} updated, {} skipped", totalUpdated, totalSkipped);
        return completed;
    }

    /**
     * Refreshes only the explicit Strava power provenance flag for historic activities.
     * Unknown values stay unknown when Strava does not return the flag; no inference is used.
     */
    public SyncStatus resyncPowerProvenance(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doResyncPowerProvenance(progress);
        }
    }

    private SyncStatus doResyncPowerProvenance(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        log.info("Starting power provenance refresh for athlete {}", profile.getStravaAthleteId());
        progress.onStage(SyncStage.REFRESH_PROVENANCE);

        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));
        int totalUpdated = 0;
        int totalSkipped = 0;
        int totalFailed = 0;

        try {
            for (Activity activity : stravaActivities()) {
                if (activity.getDeviceWatts() != null
                        || !hasPowerData(activity)
                        || activity.getExternalId() == null
                        || activity.getExternalId().isBlank()) {
                    totalSkipped++;
                    continue;
                }
                try {
                    Activity metadata = syncDataSource.fetchActivityMetadata(profile, activity.getExternalId());
                    if (metadata == null || metadata.getDeviceWatts() == null) {
                        totalSkipped++;
                        continue;
                    }
                    Activity updated = activity.toBuilder()
                            .deviceWatts(metadata.getDeviceWatts())
                            .updatedAt(Instant.now())
                            .build();
                    Activity saved = activityRepository.save(updated);
                    pipeline.run(saved, null, ftpHistory.profileOn(profile, saved), ActivityImportPipeline.METRICS_AND_EFFECT, stage -> { });
                    totalUpdated++;
                } catch (RateLimitException e) {
                    throw e;
                } catch (Exception e) {
                    log.warn("Failed to refresh power provenance for activity {}: {}",
                            activity.getExternalId(), e.getMessage());
                    totalFailed++;
                }
            }
        } catch (RateLimitException e) {
            recalculateDailyMetricsIfChanged(totalUpdated, totalSkipped);
            return statusTracker.update(new SyncStatus(
                    "rate_limited", Instant.now(), totalUpdated, totalSkipped, e.getResetsAt(), totalFailed));
        } catch (Exception e) {
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
            throw e;
        }

        if (totalUpdated > 0) {
            progress.onStage(SyncStage.UPDATE_DAILY);
            recalculateDailyMetrics(totalUpdated, totalSkipped);
        }
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
        log.info("Power provenance refresh completed: {} updated, {} skipped",
                totalUpdated, totalSkipped);
        return completed;
    }

    /**
     * Fetches Strava's activity metadata (raw sport type, trainer, commute, device) once for every
     * activity imported before those fields were stored. Resumable: refreshed activities are skipped,
     * and a rate limit ends the run as retryable.
     */
    public SyncStatus resyncActivityMetadata(SyncProgressListener progress) {
        synchronized (statusTracker.runLock()) {
            return doResyncActivityMetadata(progress);
        }
    }

    private SyncStatus doResyncActivityMetadata(SyncProgressListener progress) {
        AthleteProfile profile = getProfile();
        progress.onStage(SyncStage.REFRESH_METADATA);
        statusTracker.update(new SyncStatus("in_progress", Instant.now(), 0, 0, null));
        int totalUpdated = 0;
        int totalSkipped = 0;
        int totalFailed = 0;
        try {
            for (Activity activity : stravaActivities()) {
                if (activity.getMetadataRefreshedAt() != null
                        || activity.getExternalId() == null
                        || activity.getExternalId().isBlank()) {
                    totalSkipped++;
                    continue;
                }
                try {
                    Activity metadata = syncDataSource.fetchActivityMetadata(profile, activity.getExternalId());
                    if (metadata == null) {
                        totalSkipped++;
                        continue;
                    }
                    activityRepository.save(activity.toBuilder()
                            .stravaSportType(metadata.getStravaSportType())
                            .trainer(metadata.getTrainer())
                            .commute(metadata.getCommute())
                            .deviceName(metadata.getDeviceName())
                            .deviceWatts(activity.getDeviceWatts() != null ? activity.getDeviceWatts() : metadata.getDeviceWatts())
                            .metadataRefreshedAt(Instant.now())
                            .updatedAt(Instant.now())
                            .build());
                    totalUpdated++;
                } catch (RateLimitException e) {
                    throw e;
                } catch (Exception e) {
                    log.warn("Failed to refresh metadata for activity {}: {}", activity.getExternalId(), e.getMessage());
                    totalFailed++;
                }
            }
        } catch (RateLimitException e) {
            return statusTracker.update(new SyncStatus("rate_limited", Instant.now(), totalUpdated, totalSkipped, e.getResetsAt(), totalFailed));
        } catch (Exception e) {
            statusTracker.update(new SyncStatus("failed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
            throw e;
        }
        progress.onStage(SyncStage.COMPLETE);
        SyncStatus completed = statusTracker.update(new SyncStatus("completed", Instant.now(), totalUpdated, totalSkipped, null, totalFailed));
        log.info("Activity metadata refresh completed: {} updated, {} skipped", totalUpdated, totalSkipped);
        return completed;
    }

    /**
     * Strava rides loaded one at a time: every ride with all its streams at once (over a thousand) could exhaust the
     * heap of a small server.
     */
    private Iterable<Activity> stravaActivities() {
        List<UUID> ids = activityRepository.findIdsBySource(ActivitySource.STRAVA);
        return () -> ids.stream().map(activityRepository::findById).flatMap(java.util.Optional::stream).iterator();
    }

    private boolean hasPowerData(Activity activity) {
        return activity.getAvgPowerW() != null
                || activity.getMaxPowerW() != null
                || activity.getPowerStream() != null && activity.getPowerStream().length > 0;
    }

    private static <T> T keep(T fresh, T stored) {
        return fresh != null ? fresh : stored;
    }

    private void recalculateDailyMetricsIfChanged(int updated, int skipped) {
        if (updated > 0) {
            recalculateDailyMetrics(updated, skipped);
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

    private AthleteProfile getProfile() {
        return profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found. Connect Strava first."));
    }
}
