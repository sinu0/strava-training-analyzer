package pl.strava.analizator.domain.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class PowerCalibrationCheckTest {

    private static final double MASS = 80.0;
    private final PowerCalibrationCheck check = new PowerCalibrationCheck();

    @Test
    void honestMeterOnAClimbMatchesPhysics() {
        Climb climb = climb(1.0);

        PowerCalibration calibration = check.check(climb.time, climb.distance, climb.altitude, climb.velocity,
                climb.power, MASS, climb.mask());

        assertThat(calibration.windows()).isGreaterThanOrEqualTo(PowerCalibrationCheck.MIN_WINDOWS);
        assertThat(calibration.ratio()).isCloseTo(1.0, within(0.02));
        assertThat(calibration.verdict()).isEqualTo(CalibrationVerdict.OK);
    }

    @Test
    void meterReadingTwentyPercentHighIsSuspect() {
        Climb climb = climb(1.2);

        PowerCalibration calibration = check.check(climb.time, climb.distance, climb.altitude, climb.velocity,
                climb.power, MASS, climb.mask());

        assertThat(calibration.ratio()).isCloseTo(1.2, within(0.03));
        assertThat(calibration.verdict()).isEqualTo(CalibrationVerdict.OUT_OF_BAND);
    }

    @Test
    void flatRideCannotBeChecked() {
        Climb flat = climb(1.0);
        java.util.Arrays.fill(flat.altitude, 100.0);

        PowerCalibration calibration = check.check(flat.time, flat.distance, flat.altitude, flat.velocity,
                flat.power, MASS, flat.mask());

        assertThat(calibration.verdict()).isEqualTo(CalibrationVerdict.UNKNOWN);
        assertThat(calibration.ratio()).isNull();
    }

    @Test
    void driftDetectorProposesTheFailurePeriod() {
        List<RideCalibration> rides = new ArrayList<>();
        LocalDate day = LocalDate.of(2023, 1, 1);
        for (int i = 0; i < 30; i++) {
            double ratio = i >= 10 && i < 20 ? 1.25 : 1.0 + (i % 3 - 1) * 0.02;
            rides.add(new RideCalibration(day.plusDays(i * 3L), ratio));
        }
        rides.add(new RideCalibration(day.plusDays(200), 1.3)); // single outlier, not a period

        List<SuspectPeriod> periods = new CalibrationDriftDetector().proposePeriods(rides);

        assertThat(periods).hasSize(1);
        assertThat(periods.get(0).from()).isEqualTo(day.plusDays(30));
        assertThat(periods.get(0).to()).isEqualTo(day.plusDays(57));
        assertThat(periods.get(0).medianRatio()).isCloseTo(1.25, within(0.01));
    }

    private record Climb(int[] time, double[] distance, double[] altitude, double[] velocity, int[] power) {
        MovingMask mask() {
            return MovingMask.of(time, velocity, power, null);
        }
    }

    /** 20 minutes at 4.5 m/s up a 6% grade, power from the same physics times {@code meterFactor}. */
    private static Climb climb(double meterFactor) {
        int n = 1200;
        int[] time = new int[n];
        double[] distance = new double[n];
        double[] altitude = new double[n];
        double[] velocity = new double[n];
        int[] power = new int[n];
        double grade = 0.06;
        for (int i = 0; i < n; i++) {
            time[i] = i;
            velocity[i] = 4.5;
            distance[i] = 4.5 * i;
            altitude[i] = 200 + grade * distance[i];
            double theta = Math.atan(grade);
            double physics = 4.5 * (MASS * 9.81 * (Math.sin(theta) + PowerCalibrationCheck.CRR * Math.cos(theta)))
                    + 0.5 * PowerCalibrationCheck.airDensity(altitude[i]) * PowerCalibrationCheck.CDA * Math.pow(4.5, 3);
            power[i] = (int) Math.round(meterFactor * physics / PowerCalibrationCheck.DRIVETRAIN_EFFICIENCY);
        }
        return new Climb(time, distance, altitude, velocity, power);
    }

    @Test
    void shortClusterOfOddRidesIsNotAFailurePeriod() {
        List<RideCalibration> rides = new ArrayList<>();
        LocalDate day = LocalDate.of(2026, 7, 1);
        for (int i = 0; i < 20; i++) {
            rides.add(new RideCalibration(day.plusDays(i * 3L), 1.0));
        }
        for (int i = 0; i < 4; i++) {
            rides.add(new RideCalibration(day.plusDays(35).plusDays(i / 2), 1.35)); // trip on rough roads
        }

        assertThat(new CalibrationDriftDetector().proposePeriods(rides)).isEmpty();
    }
}
