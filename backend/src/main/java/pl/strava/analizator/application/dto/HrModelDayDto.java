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
public class HrModelDayDto {
    private LocalDate date;
    /** Recuperation time: how fast heart rate follows power (s, lower = fitter). */
    private Double tauSec;
    /** Cross-validated explained variance of the heart-rate model. */
    private Double r2;
    private Integer rides;
    /** Mean sensor trust of the window's rides (1 = trusted power meter, 0.5 = suspect). */
    private Double trustWeight;
    private Double hrAt150;
    private Double hrAt200;
    private Double hrAt250;
    /** Virtual aerobic / anaerobic thresholds (W), deflection points of the HR-power curve. */
    private Double powerLt1;
    private Double powerLt2;
    /** Virtual LSCT: power at 80% and 90% HRmax (W). */
    private Double powerAt80HrMax;
    private Double powerAt90HrMax;
    /** False when the window cannot explain HR from power (R^2 &lt; 0.3): markers are not shown. */
    private boolean reliable;
}
