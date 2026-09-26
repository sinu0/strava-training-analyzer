package pl.strava.analizator.application.dto;

import java.time.LocalDate;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrainingStateDto {
    private LocalDate date;
    /**
     * Confirmed state (two consecutive sessions agree): POSITIVE_ADAPTATION, OVERREACHING_SUSPECTED,
     * ACUTE_FATIGUE, LOWER_HR_UNCONFIRMED, NEUTRAL or UNKNOWN.
     */
    private String state;
    /** Latest single-session reading (may not be confirmed yet). */
    private String rawState;
    /** Smoothed HR vs the HR model (bpm; negative = lower HR at the same power). */
    private Double cardiacCostBpm;
    /** Smoothed RPE vs expected (positive = sessions feel harder than their workload). */
    private Double rpeResidual;
    /** Smoothed day-form deviation in percent. */
    private Double formPct;
    /** Smoothed morning check-in, -2..+2. */
    private Double wellness;
    @Builder.Default
    private List<String> reasons = List.of();
}
