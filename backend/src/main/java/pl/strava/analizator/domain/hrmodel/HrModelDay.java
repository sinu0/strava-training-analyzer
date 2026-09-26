package pl.strava.analizator.domain.hrmodel;

import java.time.LocalDate;

/**
 * Heart-rate model of the rides in the window ending on {@code date} (de Leeuw et al. 2022):
 * recuperation time tau, cross-validated R^2, HR at reference powers, virtual LT1/LT2 and power at
 * 80/90% HRmax (a virtual LSCT). Nullable = outside the fitted power range.
 */
public record HrModelDay(LocalDate date, double tau, double r2, int rides, double trustWeight, Double hrAt150,
                         Double hrAt200, Double hrAt250, Double pLt1, Double pLt2, Double pAt80HrMax,
                         Double pAt90HrMax) {

    /** Below this within-ride CV R^2 the window cannot explain HR from power (too little data or a bad meter). */
    public static final double MIN_RELIABLE_R2 = 0.3;

    public boolean reliable() {
        return r2 >= MIN_RELIABLE_R2;
    }
}
