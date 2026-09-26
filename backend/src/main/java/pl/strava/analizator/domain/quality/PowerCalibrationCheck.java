package pl.strava.analizator.domain.quality;

/**
 * Checks a power meter against the road-cycling power model of Martin et al. (1998): on steady
 * climbs (grade &ge; 4%) gravity dominates and air drag is small, so the power a rider must produce
 * follows from mass, grade and speed. The ratio of measured to modelled energy over such windows
 * reveals a mis-calibrated or failing meter (field meters deviate -0.9 &plusmn; 3.2%, Maier et al. 2017).
 */
public class PowerCalibrationCheck {

    public static final String VERSION = "power-calibration-2";
    static final double GRAVITY = 9.81;
    static final double CRR = 0.005;
    static final double CDA = 0.35;
    static final double DRIVETRAIN_EFFICIENCY = 0.976;
    static final double SEA_LEVEL_AIR_DENSITY = 1.225;
    static final double ATMOSPHERE_SCALE_HEIGHT_M = 8434;
    static final int WINDOW_SEC = 30;
    static final double MIN_GRADE = 0.04;
    static final double MIN_SPEED_MS = 2.0;
    static final double MIN_POWER_W = 100;
    static final int MIN_WINDOWS = 8;
    public static final double BAND = 0.08;
    /** A single ride is only suspect beyond this (surface, wind and drafting make one ride noisy). */
    public static final double RIDE_BAND = 0.15;

    public PowerCalibration check(int[] time, double[] distance, double[] altitude, double[] velocity, int[] power,
                                  double systemMassKg, MovingMask mask) {
        if (time == null || distance == null || altitude == null || power == null || systemMassKg <= 0) {
            return new PowerCalibration(null, 0, CalibrationVerdict.UNKNOWN);
        }
        int length = Math.min(Math.min(time.length, distance.length), Math.min(altitude.length, power.length));
        double measured = 0;
        double modelled = 0;
        int windows = 0;
        int start = 0;
        while (start < length - 1) {
            int end = start;
            while (end + 1 < length && time[end + 1] - time[start] <= WINDOW_SEC) {
                end++;
            }
            if (end > start && time[end] - time[start] >= WINDOW_SEC - 2 && mask.isContinuous(start, end)) {
                double seconds = time[end] - time[start];
                double meters = distance[end] - distance[start];
                double speed = meters / seconds;
                double grade = meters > 0 ? (altitude[end] - altitude[start]) / meters : 0;
                double meanPower = mean(power, start, end);
                if (grade >= MIN_GRADE && speed >= MIN_SPEED_MS && meanPower >= MIN_POWER_W) {
                    double theta = Math.atan(grade);
                    double resist = systemMassKg * GRAVITY * (Math.sin(theta) + CRR * Math.cos(theta)) * speed;
                    double air = 0.5 * airDensity(mean(altitude, start, end)) * CDA * Math.pow(speed, 3);
                    double kinetic = velocity != null && end < velocity.length
                            ? systemMassKg * (velocity[end] * velocity[end] - velocity[start] * velocity[start]) / (2 * seconds)
                            : 0;
                    double required = (resist + air + kinetic) / DRIVETRAIN_EFFICIENCY;
                    if (required > 0) {
                        measured += meanPower * seconds;
                        modelled += required * seconds;
                        windows++;
                    }
                }
            }
            start = end + 1;
        }
        if (windows < MIN_WINDOWS || modelled <= 0) {
            return new PowerCalibration(null, windows, CalibrationVerdict.UNKNOWN);
        }
        double ratio = measured / modelled;
        CalibrationVerdict verdict = Math.abs(ratio - 1) > BAND ? CalibrationVerdict.OUT_OF_BAND : CalibrationVerdict.OK;
        return new PowerCalibration(ratio, windows, verdict);
    }

    static double airDensity(double altitudeM) {
        return SEA_LEVEL_AIR_DENSITY * Math.exp(-altitudeM / ATMOSPHERE_SCALE_HEIGHT_M);
    }

    private static double mean(int[] values, int from, int to) {
        double sum = 0;
        for (int i = from; i <= to; i++) {
            sum += values[i];
        }
        return sum / (to - from + 1);
    }

    private static double mean(double[] values, int from, int to) {
        double sum = 0;
        for (int i = from; i <= to; i++) {
            sum += values[i];
        }
        return sum / (to - from + 1);
    }
}
