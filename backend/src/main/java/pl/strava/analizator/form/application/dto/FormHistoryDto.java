package pl.strava.analizator.form.application.dto;

import java.time.LocalDate;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FormHistoryDto {
    private LocalDate from;
    private LocalDate to;
    @Builder.Default
    private List<DailyFormDto> days = List.of();
    /** Rides clearly above the recent norm, best first. */
    @Builder.Default
    private List<ActivityFormSummaryDto> best = List.of();
    /** Rides clearly below the recent norm, worst first. */
    @Builder.Default
    private List<ActivityFormSummaryDto> worst = List.of();
}
