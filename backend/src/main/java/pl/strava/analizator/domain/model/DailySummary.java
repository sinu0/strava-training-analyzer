package pl.strava.analizator.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder(toBuilder = true)
@AllArgsConstructor
public class DailySummary {

    private UUID id;
    private LocalDate date;

    private Short activitiesCount;
    private BigDecimal totalDistanceM;
    private Integer totalTimeSec;
    private BigDecimal totalElevationM;

    // Health data
    private Short restingHrBpm;
    private BigDecimal hrvRmssd;
    private Short sleepScore;
    private Short bodyBattery;
    private Short stressAvg;
    private Integer sleepDurationSeconds;
    private Integer steps;
    private Integer activeCalories;
    private Integer deepSleepSeconds;
    private Integer lightSleepSeconds;
    private Integer remSleepSeconds;
    private Integer awakeSleepSeconds;
    private Short checkInSleepQuality;
    private Short checkInLegFreshness;
    private Short checkInMotivation;
    private Short checkInSoreness;
    private Instant checkInUpdatedAt;
    private Instant healthMetricsUpdatedAt;

    private Instant createdAt;
    private Instant updatedAt;

    /**
     * Readiness points from the morning check-in (each answer 1–5, 3 = neutral): −20 … +20, or null until all four
     * answers are given. Shared by the readiness score and the coach's recovery.
     */
    /** A measure from a device (watch, ring), not only the morning check-in answers. */
    public boolean hasDeviceMeasure() {
        return hrvRmssd != null || sleepScore != null || bodyBattery != null
                || stressAvg != null || sleepDurationSeconds != null || restingHrBpm != null;
    }

    public Integer checkInAdjustment() {
        if (checkInSleepQuality == null || checkInLegFreshness == null || checkInMotivation == null || checkInSoreness == null) {
            return null;
        }
        return (checkInSleepQuality - 3) * 2 + (checkInLegFreshness - 3) * 3 + (checkInMotivation - 3) * 2 + (3 - checkInSoreness) * 3;
    }
}
