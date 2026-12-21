package pl.strava.analizator.domain.metrics.calculator;

import java.util.LinkedHashMap;
import java.util.Map;

import pl.strava.analizator.domain.metrics.ActivityMetricCalculator;
import pl.strava.analizator.domain.metrics.PowerTimeline;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.vo.TimeInZones;

/**
 * Seconds in each zone: power as % of FTP (Coggan, 7 zones), heart rate as % of LTHR (Coggan, 5 zones) or,
 * without LTHR, % of HRmax (5 zones). A missing FTP or HR anchor leaves that part {@code null} — zones relative to the ride's own maximum are meaningless.
 */
public class TimeInZonesCalculator implements ActivityMetricCalculator<TimeInZones> {

    private static final double[] POWER_UPPER_PCT = {55, 75, 90, 105, 120, 150}; // Z7 above
    private static final double[] HR_MAX_UPPER_PCT = {60, 70, 80, 90};           // Z5 above
    private static final double[] LTHR_UPPER_PCT = {68, 83, 94, 105};            // Z5 above, same as the training effect

    @Override
    public String metricName() {
        return "time_in_zones";
    }

    @Override
    public String calculatorVersion() {
        return "4"; // 2: % of FTP / HRmax, elapsed seconds; 3: LTHR first; 4: 0 bpm (dropout) skipped
    }

    @Override
    public boolean supports(Activity activity) {
        return activity.hasPowerData() || activity.hasHeartrateData();
    }

    @Override
    public TimeInZones calculate(Activity activity, AthleteProfile profile) {
        Integer ftp = profile != null && profile.getFtpWatts() != null && profile.getFtpWatts() > 0
                ? Integer.valueOf(profile.getFtpWatts()) : null;
        Integer lthr = profile != null && profile.getLthrBpm() != null && profile.getLthrBpm() > 0
                ? Integer.valueOf(profile.getLthrBpm()) : null;
        Integer maxHr = profile != null && profile.getMaxHrBpm() != null && profile.getMaxHrBpm() > 0
                ? Integer.valueOf(profile.getMaxHrBpm()) : null;
        Integer hrAnchor = lthr != null ? lthr : maxHr;
        double[] hrUpper = lthr != null ? LTHR_UPPER_PCT : HR_MAX_UPPER_PCT;
        int[] time = activity.getTimeStream();

        // heart rate 0 is a strap dropout (Strava sends null), skipped like a power dropout
        return TimeInZones.builder()
                .powerZoneSeconds(activity.hasPowerData() && ftp != null
                        ? zoneSeconds(activity.getPowerStream(), time, ftp, POWER_UPPER_PCT, Integer.MIN_VALUE) : null)
                .hrZoneSeconds(activity.hasHeartrateData() && hrAnchor != null
                        ? zoneSeconds(activity.getHeartrateStream(), time, hrAnchor, hrUpper, 1) : null)
                .build();
    }

    /** Seconds per power zone ({@code "Z1".."Z7"}); samples below {@code minValid} (dropouts) are skipped. Shared with the training effect. */
    public static Map<String, Integer> powerZoneSeconds(int[] power, int[] time, int ftp, int minValid) {
        return zoneSeconds(power, time, ftp, POWER_UPPER_PCT, minValid);
    }

    /** Seconds per HR zone ({@code "Z1".."Z5"}, % of LTHR or of HRmax); samples below {@code minValid} are skipped. */
    public static Map<String, Integer> hrZoneSeconds(int[] hr, int[] time, int anchorBpm, boolean lthr, int minValid) {
        return zoneSeconds(hr, time, anchorBpm, lthr ? LTHR_UPPER_PCT : HR_MAX_UPPER_PCT, minValid);
    }

    private static Map<String, Integer> zoneSeconds(int[] stream, int[] time, int reference, double[] upperPct, int minValid) {
        Map<String, Integer> zones = new LinkedHashMap<>();
        for (int zone = 1; zone <= upperPct.length + 1; zone++) {
            zones.put("Z" + zone, 0);
        }
        boolean timed = time != null && time.length == stream.length;
        for (int i = 0; i < stream.length; i++) {
            if (stream[i] < minValid) continue;
            zones.merge(zoneOf(stream[i] * 100.0 / reference, upperPct), seconds(time, i, timed), Integer::sum);
        }
        return zones;
    }

    /** Duration a sample stands for: the gap to the next one, capped like a stop (see {@link PowerTimeline}). */
    private static int seconds(int[] time, int index, boolean timed) {
        if (!timed || index + 1 >= time.length) return 1;
        int gap = time[index + 1] - time[index];
        return gap >= 1 && gap <= PowerTimeline.MAX_HOLD_SEC ? gap : 1;
    }

    private static String zoneOf(double pct, double[] upperPct) {
        for (int i = 0; i < upperPct.length; i++) {
            if (pct < upperPct[i]) return "Z" + (i + 1);
        }
        return "Z" + (upperPct.length + 1);
    }
}
