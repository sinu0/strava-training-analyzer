package pl.strava.analizator.application.dto;

import java.time.LocalDate;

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
public class TrainingBlockDto {
    private LocalDate from;
    private LocalDate to;
    private Double cyclingHoursPerWeek;
    private Double tssPerWeek;
    private Double strengthSessionsPerWeek;
    private Double meanIntensityFactor;
    /** Change of power at 80% HRmax from the block's first to its last three weeks (W). */
    private Double powerAt80Change;
}
