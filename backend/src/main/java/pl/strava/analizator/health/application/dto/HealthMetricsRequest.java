package pl.strava.analizator.health.application.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Absent field = leave the stored metric unchanged. */
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class HealthMetricsRequest {
    // typed by hand: a 0 resting HR or a 900 sleep score became a measure the recovery score trusted
    @jakarta.validation.constraints.DecimalMin("1") @jakarta.validation.constraints.DecimalMax("300")
    private java.math.BigDecimal hrvRmssd;
    @jakarta.validation.constraints.Min(25) @jakarta.validation.constraints.Max(150)
    private Short restingHrBpm;
    @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(100)
    private Short sleepScore;
    @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(100)
    private Short bodyBattery;
    @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(100)
    private Short stressAvg;
    @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(86400)
    private Integer sleepDurationSeconds;
}
