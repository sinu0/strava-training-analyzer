package pl.strava.analizator.application.fitness;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.feedback.application.ActivityFeedbackService;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.ForecastPort;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.vo.DateRange;

/** Builds the load history and the cardiac-cost targets and asks the sidecar for a walk-forward forecast. */
@Service
@RequiredArgsConstructor
public class ForecastService {

    private final DailyMetricRepository dailyMetricRepository;
    private final HrModelRepository hrModelRepository;
    private final ActivityReadRepository activityReadRepository;
    private final ForecastPort forecastPort;
    private final Clock clock;

    public Map<String, Object> forecast() {
        LocalDate today = LocalDate.now(clock);
        DateRange range = DateRange.of(LocalDate.of(2000, 1, 1), today.plusDays(1));
        Map<LocalDate, Double> tss = new TreeMap<>();
        dailyMetricRepository.findNumericSeries("daily_tss", range).forEach((day, value) -> tss.put(day, value.doubleValue()));
        // a day with a ride but no TSS is unknown (null), not a rest day; a gym session or walk is not (DECISIONS)
        activityReadRepository.findAllCores().stream().filter(a -> a.getSportType() == null || a.isCycling()) // as in the PMC
                .forEach(activity -> tss.putIfAbsent(
                        activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate(), null));
        Map<LocalDate, Double> srpe = new TreeMap<>();
        dailyMetricRepository.findNumericSeries(ActivityFeedbackService.DAILY_LOAD_METRIC, range)
                .forEach((day, value) -> srpe.put(day, value.doubleValue()));
        Map<LocalDate, double[]> sums = new HashMap<>();
        for (Map.Entry<UUID, Double> cost : hrModelRepository.findRideCosts().entrySet()) {
            activityReadRepository.findCoreById(cost.getKey()).ifPresent(activity -> {
                LocalDate day = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
                double[] sum = sums.computeIfAbsent(day, key -> new double[2]);
                sum[0] += cost.getValue();
                sum[1]++;
            });
        }
        Map<LocalDate, Double> targets = new TreeMap<>();
        sums.forEach((day, sum) -> targets.put(day, sum[0] / sum[1]));
        return forecastPort.forecast(tss, srpe, targets);
    }
}
