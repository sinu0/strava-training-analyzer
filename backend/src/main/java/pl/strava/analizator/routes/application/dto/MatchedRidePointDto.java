package pl.strava.analizator.routes.application.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class MatchedRidePointDto {
    private UUID activityId;
    private String activityName;
    private OffsetDateTime startedAt;
    private Double averageSpeedKmh;
    private Integer movingTimeSec;
    private Short averagePowerW;
    private Short averageHeartrate;
    /** Normalized power of the ride (W); null when the metric is not computed. */
    private Double normalizedPowerW;
    /** Intensity factor (NP / FTP at the time); null when the metric is not computed. */
    private Double intensityFactor;
    private Integer relativeEffort;
    private double similarityPercent;
    private Double smoothedSpeedKmh;
}
