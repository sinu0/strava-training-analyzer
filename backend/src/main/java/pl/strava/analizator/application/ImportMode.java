package pl.strava.analizator.application;

import java.util.Arrays;
import java.util.Locale;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What an import job does; stored by name on the processing job. */
@Getter
@RequiredArgsConstructor
public enum ImportMode {
    RECENT(SyncStage.FETCH_SUMMARY, false),
    FULL(SyncStage.FETCH_SUMMARY, false),
    POWER_PROVENANCE(SyncStage.REFRESH_PROVENANCE, true),
    ACTIVITY_METADATA(SyncStage.REFRESH_METADATA, true),
    PHOTOS(SyncStage.REFRESH_PHOTOS, true),
    STREAMS(SyncStage.REFRESH_STREAMS, true);

    private final SyncStage initialStage;
    /** Refreshes rides already stored instead of importing new ones. */
    private final boolean repair;

    /** Case-insensitive; no mode means {@link #RECENT}. */
    public static ImportMode parse(String requested) {
        if (requested == null || requested.isBlank()) {
            return RECENT;
        }
        String name = requested.trim().toUpperCase(Locale.ROOT);
        return Arrays.stream(values()).filter(mode -> mode.name().equals(name)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Import mode must be one of " + Arrays.toString(values())));
    }
}
