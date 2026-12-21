package pl.strava.analizator.health.application.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Absent field = leave the stored metric unchanged. */
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class HealthMetricsRequest {
    private java.math.BigDecimal hrvRmssd;
    private Short restingHrBpm;
    private Short sleepScore;
    private Short bodyBattery;
    private Short stressAvg;
    private Integer sleepDurationSeconds;
}
