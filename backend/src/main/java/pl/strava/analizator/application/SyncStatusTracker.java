package pl.strava.analizator.application;

import java.time.Instant;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.domain.model.SyncState;
import pl.strava.analizator.domain.port.SyncStateRepository;

/**
 * The one Strava run status shared by syncs and repairs, persisted so a restart can recover it,
 * and the lock that keeps those runs from overlapping.
 */
@Component
@RequiredArgsConstructor
public class SyncStatusTracker {

    private static final Logger log = LoggerFactory.getLogger(SyncStatusTracker.class);

    private final SyncStateRepository syncStateRepository;
    private final Object runLock = new Object();
    private volatile SyncStatus lastSyncStatus = new SyncStatus("idle", null, 0, 0, null);

    @PostConstruct
    public void loadSyncStateFromDb() {
        syncStateRepository.findFirst().ifPresent(state -> {
            SyncStatus persistedStatus = new SyncStatus(
                    state.getStatus(),
                    state.getLastSyncAt(),
                    state.getImportedTotal(),
                    state.getSkippedTotal(),
                    state.getRateLimitResetsAt()
            );

            if ("in_progress".equals(persistedStatus.getStatus())) {
                log.warn("Recovering interrupted Strava sync started at {}", persistedStatus.getLastSyncAt());
                update(new SyncStatus(
                        "failed",
                        persistedStatus.getLastSyncAt(),
                        persistedStatus.getImported(),
                        persistedStatus.getSkipped(),
                        null
                ));
                return;
            }

            lastSyncStatus = persistedStatus;
            recoverExpiredRateLimit();
        });
    }

    /** Never takes the run lock, so it answers while a run is in progress. */
    public SyncStatus current() {
        recoverExpiredRateLimit();
        return lastSyncStatus;
    }

    public SyncStatus update(SyncStatus status) {
        lastSyncStatus = status;
        persist(status);
        return status;
    }

    /** Syncs and repairs hold this for their whole run, so only one of them talks to Strava at a time. */
    public Object runLock() {
        return runLock;
    }

    private void recoverExpiredRateLimit() {
        SyncStatus current = lastSyncStatus;
        if (!"rate_limited".equals(current.getStatus())) return;
        Instant resetAt = current.getRateLimitResetsAt();
        if (resetAt != null && Instant.now().isBefore(resetAt)) return;

        log.info("Strava rate-limit window expired; marking incomplete sync as failed and retryable");
        update(new SyncStatus("failed", current.getLastSyncAt(), current.getImported(), current.getSkipped(), null));
    }

    private void persist(SyncStatus status) {
        syncStateRepository.findFirst().ifPresent(existing -> {
            SyncState updated = SyncState.builder()
                    .id(existing.getId())
                    .status(status.getStatus())
                    .lastSyncAt(status.getLastSyncAt())
                    .importedTotal(status.getImported())
                    .skippedTotal(status.getSkipped())
                    .rateLimitResetsAt(status.getRateLimitResetsAt())
                    .updatedAt(Instant.now())
                    .build();
            syncStateRepository.save(updated);
        });
    }
}
