package pl.strava.analizator.domain.form;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * One training row for the form model: targets ({@code logSpeed}, {@code logPower} only for measured
 * power) and features describing the segment, the conditions and the effort. Nullable = not measured.
 * Deliberately no training-load features: the residual has to capture form, not explain it away.
 */
public record FormEffortSample(
        UUID effortId,
        UUID activityId,
        long segmentId,
        OffsetDateTime startedAt,
        LocalDate date,
        double logSpeed,
        Double logPower,
        Double priorLogSpeed,
        Double priorLogPower,
        int priorCount,
        int priorPowerCount,
        double distanceM,
        Double averageGrade,
        Double elevationGainM,
        int durationSec,
        Double averageHeartrate,
        Double averageCadence,
        Double secondsIntoRide,
        Double kilojoulesBefore,
        Double headwindMs,
        Double crosswindMs,
        Double temperatureC,
        int hourOfDay,
        String gearKey,
        double powerTrustWeight) {

    public FormEffortSample(UUID effortId, UUID activityId, long segmentId, OffsetDateTime startedAt, LocalDate date,
                            double logSpeed, Double logPower, Double priorLogSpeed, Double priorLogPower, int priorCount,
                            int priorPowerCount, double distanceM, Double averageGrade, Double elevationGainM,
                            int durationSec, Double averageHeartrate, Double averageCadence, Double secondsIntoRide,
                            Double kilojoulesBefore, Double headwindMs, Double crosswindMs, Double temperatureC,
                            int hourOfDay, String gearKey) {
        this(effortId, activityId, segmentId, startedAt, date, logSpeed, logPower, priorLogSpeed, priorLogPower,
                priorCount, priorPowerCount, distanceM, averageGrade, elevationGainM, durationSec, averageHeartrate,
                averageCadence, secondsIntoRide, kilojoulesBefore, headwindMs, crosswindMs, temperatureC, hourOfDay,
                gearKey, 1.0);
    }
}
