package pl.strava.analizator.application;

import pl.strava.analizator.domain.model.DataAvailability;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.application.dto.LoadScenarioDto;
import pl.strava.analizator.application.dto.LoadScenarioPointDto;
import pl.strava.analizator.application.dto.PmcDataDto;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.domain.i18n.Lang;

@Service
@RequiredArgsConstructor
public class LoadScenarioService {

    private final AnalyticsService analyticsService;
    private final TrainingPlanService trainingPlanService;
    private final pl.strava.analizator.domain.port.DailyMetricRepository dailyMetricRepository;
    private final java.time.Clock clock;

    public LoadScenarioDto calculate(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) throw new IllegalArgumentException(Lang.of("Data początkowa nie może być późniejsza niż końcowa.", "The start date must not be later than the end date."));
        if (to.isAfter(from.plusDays(90))) throw new IllegalArgumentException(Lang.of("Scenariusz może obejmować najwyżej 90 dni.", "A scenario can cover at most 90 days."));

        LocalDate today = LocalDate.now(clock);
        // a range starting later has no PMC on its eve yet: replay the plans from tomorrow and show only the range
        LocalDate start = from.isAfter(today.plusDays(1)) ? today.plusDays(1) : from;
        LocalDate baselineDate = start.minusDays(1);
        List<PmcDataDto> baselinePoints = analyticsService.getPmc(baselineDate, baselineDate);
        PmcDataDto baseline = baselinePoints.isEmpty() ? null : baselinePoints.get(0);
        if (baseline == null || isMissingBaseline(baseline)) {
            return LoadScenarioDto.builder()
                    .from(from).to(to).availability(DataAvailability.UNKNOWN)
                    .assumptions(List.of(Lang.of("Brak bieżących CTL/ATL; scenariusz nie został policzony od sztucznego zera.", "No current CTL/ATL; the scenario was not calculated from a made-up zero.")))
                    .points(List.of()).build();
        }

        Map<LocalDate, BigDecimal> plannedTss = trainingPlanService.getPlans(start, to).stream()
                .filter(plan -> !"SKIPPED".equals(plan.getStatus()))
                .collect(Collectors.toMap(TrainingPlanDto::getDate,
                        plan -> plan.getPlannedTss() != null ? plan.getPlannedTss() : BigDecimal.ZERO,
                        BigDecimal::add));
        // days already ridden count what was ridden: past days always, today once a ride has a load
        Map<LocalDate, BigDecimal> riddenTss = start.isAfter(today) ? Map.of()
                : dailyMetricRepository.findNumericSeries("daily_tss",
                        pl.strava.analizator.domain.vo.DateRange.of(start, to.isBefore(today) ? to : today));
        double ctl = baseline.getCtl().doubleValue();
        double atl = baseline.getAtl().doubleValue();
        List<LoadScenarioPointDto> points = new ArrayList<>();
        for (LocalDate date = start; !date.isAfter(to); date = date.plusDays(1)) {
            BigDecimal ridden = riddenTss.get(date);
            BigDecimal tss = date.isBefore(today) ? (ridden != null ? ridden : BigDecimal.ZERO)
                    : ridden != null && ridden.signum() > 0 ? ridden
                    : plannedTss.getOrDefault(date, BigDecimal.ZERO);
            double form = ctl - atl; // start of the day, like TSB in the PMC: the day's own load shows tomorrow
            ctl = CtlAtlTsbCalculator.nextCtl(ctl, tss.doubleValue());
            atl = CtlAtlTsbCalculator.nextAtl(atl, tss.doubleValue());
            if (date.isBefore(from)) continue;
            points.add(LoadScenarioPointDto.builder()
                    .date(date)
                    .plannedTss(tss)
                    .ctl(decimal(ctl))
                    .atl(decimal(atl))
                    .form(decimal(form))
                    .build());
        }
        return LoadScenarioDto.builder()
                .from(from).to(to).availability(DataAvailability.AVAILABLE)
                .assumptions(List.of(
                        Lang.of("Scenariusz deterministyczny, nie prognoza wyniku.", "A calculation from your plan, not a forecast of results."),
                        Lang.of("CTL ma stałą czasową 42 dni, ATL 7 dni.", "CTL has a time constant of 42 days, ATL 7 days."),
                        Lang.of("Dni bez zaplanowanego TSS przyjmują obciążenie 0.", "Days without a planned TSS count as 0.")))
                .points(points).build();
    }

    private boolean isMissingBaseline(PmcDataDto baseline) {
        return baseline.getCtl() == null || baseline.getAtl() == null;
    }

    private BigDecimal decimal(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
