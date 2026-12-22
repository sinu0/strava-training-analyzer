package pl.strava.analizator.domain.workout;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.DataAvailability;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.WorkoutStep;

/** Time-weighted comparison against an immutable workout, with explicit sampling coverage. */
public class WorkoutComplianceEvaluator {
    public static final String VERSION = "workout-compliance-v3";

    public WorkoutCompliance evaluate(List<WorkoutStep> snapshot, Integer ftp, Activity activity) {
        if (activity == null || ftp == null || ftp <= 0 || snapshot == null || snapshot.isEmpty())
            return unknown(Lang.of("Brak historycznego snapshotu lub FTP.", "The plan has no saved steps or FTP."));
        if (!Boolean.TRUE.equals(activity.getDeviceWatts())) return unknown(Lang.of("Brak potwierdzenia pomiaru mocy z urządzenia.", "The power was not measured by a device."));
        int[] watts = activity.getPowerStream(), times = activity.getTimeStream();
        if (watts == null || times == null || times.length < 2 || watts.length != times.length)
            return unknown(Lang.of("Brak zgodnych strumieni czasu i mocy.", "The time and power data do not match."));
        List<WorkoutStep> steps = WorkoutStepExpander.expand(snapshot);
        if (steps.stream().anyMatch(s -> s.getDurationSec() == null || s.getDurationSec() <= 0))
            return unknown(Lang.of("Otwarte kroki wymagają zapisanej osi czasu wykonania.", "Open steps need a recorded workout timeline."));
        List<TargetWindow> windows = new ArrayList<>();
        long cursorMs = 0;
        for (WorkoutStep step : steps) {
            long endMs = cursorMs + step.getDurationSec() * 1_000L;
            if (step.getPowerPctFtpLow() != null && step.getPowerPctFtpHigh() != null) {
                windows.add(new TargetWindow(cursorMs, endMs,
                        step.getPowerPctFtpLow(), step.getPowerPctFtpHigh()));
            }
            cursorMs = endMs;
        }
        return evaluateWindows(windows, ftp, activity);
    }

    public WorkoutCompliance evaluate(WorkoutTimelineReconstructor.Timeline timeline, Integer ftp, Activity activity) {
        if (timeline == null || timeline.availability() != DataAvailability.AVAILABLE) {
            return unknown(timeline != null && timeline.reason() != null
                    ? timeline.reason() : Lang.of("Brak odtworzonej osi czasu wykonania.", "The workout timeline could not be rebuilt."));
        }
        if (activity == null || activity.getStartedAt() == null || ftp == null || ftp <= 0) {
            return unknown(Lang.of("Brak początku nagrania lub FTP.", "The start of the recording or the FTP is missing."));
        }
        List<TargetWindow> windows = timeline.segments().stream()
                .filter(segment -> segment.powerPctFtpLow() != null && segment.powerPctFtpHigh() != null)
                .map(segment -> new TargetWindow(
                        Duration.between(activity.getStartedAt().toInstant(), segment.startedAt()).toMillis(),
                        Duration.between(activity.getStartedAt().toInstant(), segment.endedAt()).toMillis(),
                        segment.powerPctFtpLow(), segment.powerPctFtpHigh()))
                .toList();
        return evaluateWindows(windows, ftp, activity);
    }

    private WorkoutCompliance evaluateWindows(List<TargetWindow> windows, Integer ftp, Activity activity) {
        if (activity == null || ftp == null || ftp <= 0) return unknown(Lang.of("Brak aktywności lub FTP.", "The activity or the FTP is missing."));
        if (!Boolean.TRUE.equals(activity.getDeviceWatts())) return unknown(Lang.of("Brak potwierdzenia pomiaru mocy z urządzenia.", "The power was not measured by a device."));
        int[] watts = activity.getPowerStream(), times = activity.getTimeStream();
        if (watts == null || times == null || times.length < 2 || watts.length != times.length)
            return unknown(Lang.of("Brak zgodnych strumieni czasu i mocy.", "The time and power data do not match."));
        long expected = windows.stream().mapToLong(window -> Math.max(0, window.endMs - window.startMs)).sum();
        if (expected == 0) return unknown(Lang.of("Brak porównywalnych celów mocy.", "There are no power targets to compare."));
        long observed = 0, matched = 0;
        for (int i = 0; i + 1 < times.length; i++) {
            long start = times[i] * 1_000L, end = times[i + 1] * 1_000L;
            if (start < 0 || end <= start) return unknown(Lang.of("Strumień czasu nie jest rosnący.", "The time data is out of order."));
            // Long recording gaps must not be interpreted as a sustained sample.
            if (end - start > 10_000 || watts[i] < 0) continue;
            for (TargetWindow window : windows) {
                long overlap = Math.max(0, Math.min(end, window.endMs) - Math.max(start, window.startMs));
                if (overlap > 0) {
                    observed += overlap;
                    // a single-value target (ZWO Power="0.88" → 88–88 %) never matches whole watts: score a band of at
                    // least ±3 % FTP around it, about what ERG holds; wider bands from templates stay as they are
                    double mid = (window.lowPct + window.highPct) / 2.0;
                    double low = Math.min(window.lowPct, mid - MIN_HALF_BAND_PCT), high = Math.max(window.highPct, mid + MIN_HALF_BAND_PCT);
                    if (watts[i] >= ftp * low / 100.0 && watts[i] <= ftp * high / 100.0) matched += overlap;
                }
            }
        }
        if (observed == 0) return unknown(Lang.of("Brak porównywalnego odcinka nagrania.", "No part of the recording can be compared."));
        double coverage = Math.min(1, observed / (double) expected);
        return WorkoutCompliance.builder().availability(coverage >= 0.9 ? DataAvailability.AVAILABLE : DataAvailability.PARTIAL)
                .score(coverage >= 0.9 ? (int)Math.round(matched * 100.0 / observed) : null)
                .coverage(coverage).reason(coverage >= 0.9 ? Lang.of("Czas w celu mocy; pomiar urządzenia.", "Time in the power target; measured by a device.") : Lang.of("Za małe pokrycie czasowe, aby ocenić wykonanie.", "Too little of the workout was recorded to rate it.")).build();
    }

    static final double MIN_HALF_BAND_PCT = 3;

    private record TargetWindow(long startMs, long endMs, int lowPct, int highPct) {
    }

    public WorkoutCompliance unknown(String reason) {
        return WorkoutCompliance.builder().availability(DataAvailability.UNKNOWN).reason(reason).build();
    }
}
