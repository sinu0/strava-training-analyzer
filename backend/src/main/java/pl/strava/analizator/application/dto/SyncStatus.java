package pl.strava.analizator.application.dto;

import java.time.Instant;

import lombok.AllArgsConstructor;
import lombok.Value;

/** State of the last Strava sync or repair run: {@code idle}, {@code in_progress}, {@code completed}, {@code rate_limited} or {@code failed}. */
@Value
@AllArgsConstructor
public class SyncStatus {
    String status;
    Instant lastSyncAt;
    int imported;
    int skipped;
    Instant rateLimitResetsAt;
    /** Activities whose import or derived-data pipeline failed in the last run (in memory, not persisted). */
    int failed;

    public SyncStatus(String status, Instant lastSyncAt, int imported, int skipped, Instant rateLimitResetsAt) {
        this(status, lastSyncAt, imported, skipped, rateLimitResetsAt, 0);
    }
}
