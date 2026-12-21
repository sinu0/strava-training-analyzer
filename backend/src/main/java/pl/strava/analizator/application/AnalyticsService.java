package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.FtpProgressDto;
import pl.strava.analizator.application.dto.PeriodComparisonDto;
import pl.strava.analizator.application.dto.PeriodSummaryDto;
import pl.strava.analizator.application.dto.PmcDataDto;
import pl.strava.analizator.application.dto.PowerCurveDto;
import pl.strava.analizator.application.dto.WeeklyMmpDto;
import pl.strava.analizator.application.dto.WeeklySummaryDto;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DataAvailability;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.vo.BestEfforts;
import pl.strava.analizator.domain.vo.DateRange;

/** Riding over time from stored values: PMC, power curve, weekly and period totals, FTP. */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private static final Map<Integer, String> DURATION_LABELS = Map.ofEntries(
            Map.entry(1, "1s"), Map.entry(5, "5s"), Map.entry(10, "10s"),
            Map.entry(30, "30s"), Map.entry(60, "1min"), Map.entry(120, "2min"),
            Map.entry(300, "5min"), Map.entry(600, "10min"), Map.entry(1200, "20min"),
            Map.entry(1800, "30min"), Map.entry(3600, "60min"), Map.entry(5400, "90min"),
            Map.entry(7200, "120min")
    );

    private final Clock clock;
    private final DailyMetricRepository dailyMetricRepository;
    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository activityMetricRepository;
    private final AthleteProfileRepository athleteProfileRepository;

    /**
     * PMC chart: CTL/ATL/TSB time series with day-over-day deltas.
     */
    public List<PmcDataDto> getPmc(LocalDate from, LocalDate to) {
        return new TrainingLoadService(dailyMetricRepository).getPoints(from, to);
    }

    /**
     * Aggregate power curve: best efforts across all activities in the date range.
     */
    public PowerCurveDto getPowerCurve(LocalDate from, LocalDate to) {
        return getPowerCurve(from, to, false);
    }

    public PowerCurveDto getPowerCurve(LocalDate from, LocalDate to, boolean includeUnverified) {
        List<ActivityCoreView> activities = findActivitiesBetween(from, to);

        Map<Integer, Double> bestEfforts = new TreeMap<>();

        List<UUID> ids = activities.stream()
                .filter(a -> includeUnverified || Boolean.TRUE.equals(a.getDeviceWatts()))
                .map(ActivityCoreView::getId).toList();
        for (BestEfforts curve : activityMetricRepository.findPowerCurves(ids).values()) {
            curve.getEfforts().forEach((duration, watts) -> bestEfforts.merge(duration, watts, Double::max));
        }

        return PowerCurveDto.builder().efforts(bestEfforts).source(includeUnverified ? "MIXED_UNVERIFIED" : "MEASURED_ONLY")
                .measuredActivities((int)activities.stream().filter(a -> Boolean.TRUE.equals(a.getDeviceWatts())).count())
                .estimatedActivities((int)activities.stream().filter(a -> Boolean.FALSE.equals(a.getDeviceWatts())).count())
                .unknownSourceActivities((int)activities.stream().filter(a -> a.getDeviceWatts() == null).count()).build();
    }

    /**
     * Weekly summaries for the last N weeks.
     */
    public List<WeeklySummaryDto> getWeeklySummaries(int weeks) {
        LocalDate now = LocalDate.now(clock);
        LocalDate start = now.minusWeeks(weeks).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        // ride count, km and hours are cycling figures (DECISIONS); the week's load below is every activity's
        List<ActivityCoreView> activities = activityReadRepository.findCoresBetween(
                startOfDay(start),
                startOfNextDay(now)).stream().filter(ActivityCoreView::isCycling).toList();

        // the same load as the PMC (power TSS if measured, else HR TSS; walks without a load skipped)
        Map<LocalDate, BigDecimal> dailyTss = dailyMetricRepository.findNumericSeries("daily_tss", DateRange.of(start, now));

        // Group by ISO week start (Monday) of the rider's local date, not the UTC one
        Map<LocalDate, List<ActivityCoreView>> weekGroups = new LinkedHashMap<>();
        for (ActivityCoreView a : activities) {
            if (a.getStartedAt() != null) {
                LocalDate weekStart = a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()
                        .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                weekGroups.computeIfAbsent(weekStart, k -> new ArrayList<>()).add(a);
            }
        }

        List<WeeklySummaryDto> result = new ArrayList<>();
        for (LocalDate weekStart = start; !weekStart.isAfter(now); weekStart = weekStart.plusWeeks(1)) {
            List<ActivityCoreView> weekActivities = weekGroups.getOrDefault(weekStart, List.of());

            BigDecimal totalDist = BigDecimal.ZERO;
            int totalTime = 0;
            BigDecimal totalElev = BigDecimal.ZERO;
            BigDecimal totalTss = BigDecimal.ZERO;

            for (ActivityCoreView a : weekActivities) {
                if (a.getDistanceM() != null) totalDist = totalDist.add(a.getDistanceM());
                if (a.getMovingTimeSec() != null) totalTime += a.getMovingTimeSec();
                if (a.getElevationGainM() != null) totalElev = totalElev.add(a.getElevationGainM());
            }
            for (int day = 0; day < 7; day++) {
                BigDecimal tss = dailyTss.get(weekStart.plusDays(day));
                if (tss != null) totalTss = totalTss.add(tss);
            }
            // a ride day without a daily TSS (no power, HR or FTP) makes the week's load unknown, never a low number
            boolean tssUnknown = weekActivities.stream().anyMatch(a -> a.getStartedAt() != null
                    && !dailyTss.containsKey(a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()));
            if (tssUnknown) totalTss = null;

            result.add(WeeklySummaryDto.builder()
                    .weekStart(weekStart)
                    .activityCount(weekActivities.size())
                    .totalDistanceM(totalDist)
                    .totalTimeSec(totalTime)
                    .totalElevationM(totalElev)
                    .totalTss(totalTss)
                    .build());
        }
        return result;
    }

    public PeriodComparisonDto comparePeriodsTyped(
            LocalDate p1From, LocalDate p1To, LocalDate p2From, LocalDate p2To) {
        PeriodSummaryDto period1 = getTypedSummaryForRange(p1From, p1To);
        PeriodSummaryDto period2 = getTypedSummaryForRange(p2From, p2To);
        DataAvailability availability = period1.getActivityCount() == 0 && period2.getActivityCount() == 0
                ? DataAvailability.UNKNOWN : DataAvailability.AVAILABLE;
        return PeriodComparisonDto.builder()
                .period1(period1)
                .period2(period2)
                .availability(availability)
                .build();
    }

    private PeriodSummaryDto getTypedSummaryForRange(LocalDate from, LocalDate to) {
        List<ActivityCoreView> activities = findActivitiesBetween(from, to);
        BigDecimal totalDist = BigDecimal.ZERO;
        int totalTime = 0;
        BigDecimal totalElev = BigDecimal.ZERO;
        for (ActivityCoreView activity : activities) {
            if (activity.getDistanceM() != null) totalDist = totalDist.add(activity.getDistanceM());
            if (activity.getMovingTimeSec() != null) totalTime += activity.getMovingTimeSec();
            if (activity.getElevationGainM() != null) totalElev = totalElev.add(activity.getElevationGainM());
        }
        return PeriodSummaryDto.builder()
                .from(from)
                .to(to)
                .activityCount(activities.size())
                .totalDistanceM(totalDist)
                .totalTimeSec(totalTime)
                .totalElevationM(totalElev)
                .build();
    }

    /**
     * FTP progress: current FTP from the profile, trend from the logged profile FTP, the power-curve
     * estimate as a separate suggestion.
     * If {@code from}/{@code to} are null the default is last 90 days.
     */
    public FtpProgressDto getFtpProgress(LocalDate from, LocalDate to) {
        AthleteProfile profile = athleteProfileRepository.findFirst()
                .orElse(null);

        Short profileFtp = profile != null ? profile.getFtpWatts() : null;

        LocalDate rangeEnd   = to   != null ? to   : LocalDate.now(clock);
        LocalDate rangeStart = from != null ? from : rangeEnd.minusDays(90);
        DateRange range = DateRange.of(rangeStart, rangeEnd);
        Map<LocalDate, BigDecimal> ftpSeries = dailyMetricRepository.findNumericSeries(MetricNames.FTP, range);

        List<FtpProgressDto.FtpPoint> history = ftpSeries.entrySet().stream()
                .map(e -> FtpProgressDto.FtpPoint.builder()
                        .date(e.getKey().toString())
                        .value(e.getValue())
                        .build())
                .toList();

        Short currentFtp = profile != null && profile.hasFtp() ? profileFtp : null;
        Short estimatedFtp = dailyMetricRepository.findNumericSeries(MetricNames.ESTIMATED_FTP,
                        DateRange.of(LocalDate.now(clock).minusDays(7), LocalDate.now(clock)))
                .values().stream().reduce((first, last) -> last)
                .map(value -> (short) Math.round(value.doubleValue())).orElse(null);

        String trend = "stagnant";
        double changePercent = 0;

        if (history.size() >= 2) {
            BigDecimal oldest = history.get(0).getValue();
            BigDecimal newest = history.get(history.size() - 1).getValue();
            if (oldest.compareTo(BigDecimal.ZERO) > 0) {
                changePercent = newest.subtract(oldest)
                        .divide(oldest, 4, RoundingMode.HALF_UP)
                        .multiply(BigDecimal.valueOf(100))
                        .doubleValue();
            }
            if (changePercent > 1.0) trend = "up";
            else if (changePercent < -1.0) trend = "down";
        }

        return FtpProgressDto.builder()
                .currentFtp(currentFtp)
                .estimatedFtp(estimatedFtp)
                .trend(trend)
                .changePercent(changePercent)
                .history(history)
                .build();
    }

    /**
     * Weekly MMP: for each ISO week in the range, return the best power at each
     * standard duration across all activities that week.
     */
    public List<WeeklyMmpDto> getWeeklyMmp(LocalDate from, LocalDate to) {
        List<ActivityCoreView> activities = findActivitiesBetween(from, to);

        Map<LocalDate, Map<Integer, Double>> weekBests = new TreeMap<>();

        // measured power only (DECISIONS: estimated power is never a measurement), as in the power curve
        Map<UUID, BestEfforts> curves = activityMetricRepository.findPowerCurves(
                activities.stream().filter(a -> Boolean.TRUE.equals(a.getDeviceWatts())).map(ActivityCoreView::getId).toList());
        for (ActivityCoreView a : activities) {
            BestEfforts curve = curves.get(a.getId());
            if (a.getStartedAt() == null || curve == null) {
                continue;
            }
            LocalDate weekStart = a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()
                    .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            Map<Integer, Double> best = weekBests.computeIfAbsent(weekStart, k -> new TreeMap<>());
            curve.getEfforts().forEach((duration, watts) -> best.merge(duration, watts, Double::max));
        }

        List<WeeklyMmpDto> result = new ArrayList<>();
        for (Map.Entry<LocalDate, Map<Integer, Double>> entry : weekBests.entrySet()) {
            LocalDate weekStart = entry.getKey();
            int isoYear = weekStart.get(IsoFields.WEEK_BASED_YEAR);
            int isoWeek = weekStart.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
            String label = String.format("%d-W%02d", isoYear, isoWeek);

            Map<String, Integer> labeled = new LinkedHashMap<>();
            for (Map.Entry<Integer, Double> e : entry.getValue().entrySet()) {
                String durationLabel = DURATION_LABELS.getOrDefault(e.getKey(), e.getKey() + "s");
                labeled.put(durationLabel, (int) Math.round(e.getValue()));
            }
            result.add(new WeeklyMmpDto(label, weekStart, labeled));
        }
        return result;
    }

    /** Rides in [from, to]: every caller is cycling analytics (power curve, zones, period summary, weekly MMP). */
    private List<ActivityCoreView> findActivitiesBetween(LocalDate from, LocalDate to) {
        return activityReadRepository.findCoresBetween(startOfDay(from), startOfNextDay(to)).stream()
                .filter(ActivityCoreView::isCycling).toList();
    }

    private OffsetDateTime startOfDay(LocalDate date) {
        return date.atStartOfDay(clock.getZone()).toOffsetDateTime();
    }

    private OffsetDateTime startOfNextDay(LocalDate date) {
        return date.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
    }
}
