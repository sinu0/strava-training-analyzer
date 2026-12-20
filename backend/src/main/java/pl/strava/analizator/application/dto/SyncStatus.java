package pl.strava.analizator.application.dto;

import java.time.Instant;

import lombok.Value;

/** State of the last Strava sync or repair run: {@code idle}, {@code in_progress}, {@code completed}, {@code rate_limited} or {@code failed}. */
@Value
public class SyncStatus {
    String status;
    Instant lastSyncAt;
    int imported;
    int skipped;
    Instant rateLimitResetsAt;
}
