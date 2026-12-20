package pl.strava.analizator.application;

/** Progress stages of a Strava import or repair run, stored on the processing job. */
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
