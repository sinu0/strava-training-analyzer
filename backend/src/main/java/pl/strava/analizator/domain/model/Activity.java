package pl.strava.analizator.domain.model;

import pl.strava.analizator.segments.domain.SegmentEffort;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import pl.strava.analizator.domain.vo.Lap;

@Getter
@Builder(toBuilder = true)
@AllArgsConstructor
public class Activity {

    private UUID id;
    private String externalId;
    private String source;
    private String sportType;
    private String name;
    private String description;

    private OffsetDateTime startedAt;
    private Integer elapsedTimeSec;
    private Integer movingTimeSec;

    private BigDecimal distanceM;
    private BigDecimal elevationGainM;
    private BigDecimal elevationLossM;

    private BigDecimal avgSpeedMs;
    private BigDecimal maxSpeedMs;

    private Short avgHeartrate;
    private Short maxHeartrate;

    private Short avgPowerW;
    private Boolean deviceWatts;
    /** Raw Strava sport type (e.g. Ride, VirtualRide, EBikeRide); null for rides imported before it was stored. */
    private String stravaSportType;
    private Boolean trainer;
    private Boolean commute;
    private String deviceName;
    private Instant metadataRefreshedAt;
    private Short maxPowerW;

    private Short avgCadence;
    private Short maxCadence;

    private Integer calories;
    private Integer relativeEffort;
    private BigDecimal avgTempC;

    private UUID gearId;
    private String summaryPolyline;
    private List<String> photoUrls;

    private List<String> tags;

    // Streams — time-series data for metric calculators
    private int[] powerStream;
    private int[] heartrateStream;
    private int[] cadenceStream;
    private double[] altitudeStream;
    private int[] timeStream;
    private double[] latStream;
    private double[] lngStream;
    private double[] distanceStream;
    private double[] velocityStream;

    private List<Lap> laps;

    // Imported with a detailed Strava activity and persisted separately.
    private List<SegmentEffort> segmentEfforts;
    private String segmentDataAvailability;

    private Instant createdAt;
    private Instant updatedAt;

    /** These streams, each one this fetch lacks taken from {@code stored}: an empty fetch (4xx on /streams) must not wipe kept streams. */
    public Activity keepingStreamsOf(Activity stored) {
        if (stored == null) return this;
        return toBuilder()
                .powerStream(powerStream != null ? powerStream : stored.powerStream)
                .heartrateStream(heartrateStream != null ? heartrateStream : stored.heartrateStream)
                .cadenceStream(cadenceStream != null ? cadenceStream : stored.cadenceStream)
                .altitudeStream(altitudeStream != null ? altitudeStream : stored.altitudeStream)
                .timeStream(timeStream != null ? timeStream : stored.timeStream)
                .latStream(latStream != null ? latStream : stored.latStream)
                .lngStream(lngStream != null ? lngStream : stored.lngStream)
                .distanceStream(distanceStream != null ? distanceStream : stored.distanceStream)
                .velocityStream(velocityStream != null ? velocityStream : stored.velocityStream)
                .build();
    }

    public boolean hasPowerData() {
        return powerStream != null && powerStream.length > 0;
    }

    public boolean hasHeartrateData() {
        return heartrateStream != null && heartrateStream.length > 0;
    }

    public boolean hasVelocityData() {
        return velocityStream != null && velocityStream.length > 0;
    }

    public boolean hasAltitudeData() {
        return altitudeStream != null && altitudeStream.length > 0;
    }

    public boolean hasGpsData() {
        return latStream != null && latStream.length > 0
                && lngStream != null && lngStream.length > 0;
    }

    /** Zwift and other virtual rides: speed and segments come from a game, not the road. */
    public boolean isVirtualRide() {
        return isVirtualRide(stravaSportType, deviceName);
    }

    public static boolean isVirtualRide(String stravaSportType, String deviceName) {
        return "VirtualRide".equals(stravaSportType)
                || (deviceName != null && deviceName.toLowerCase(Locale.ROOT).contains("zwift"));
    }

    /** Ridden indoors (trainer or virtual): no wind, no drafting, no traffic. */
    public boolean isIndoor() {
        return isIndoor(trainer, stravaSportType, deviceName);
    }

    /** The single indoor rule, shared with {@link ActivityCoreView}. */
    public static boolean isIndoor(Boolean trainer, String stravaSportType, String deviceName) {
        return Boolean.TRUE.equals(trainer) || isVirtualRide(stravaSportType, deviceName);
    }

    /** Any bike ride, including virtual ones (power, load and time are real). */
    public boolean isCycling() {
        return SportTypes.isCycling(sportType);
    }

    /** A bike ride on a real road: distance, speed and elevation mean something (not virtual, not on a trainer). */
    public boolean isOutdoorCycling() {
        return SportTypes.isOutdoorCycling(sportType) && !isIndoor();
    }

    public boolean isEBike() {
        return stravaSportType != null
                && (stravaSportType.startsWith("EBike") || "EMountainBikeRide".equals(stravaSportType));
    }
}
