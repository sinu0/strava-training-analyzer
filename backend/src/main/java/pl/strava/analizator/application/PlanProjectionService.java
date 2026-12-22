package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.TrainingAdjustmentSuggestionDto;
import pl.strava.analizator.application.dto.TrainingDayProjectionDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.state.DayTypeClassifier;
import pl.strava.analizator.domain.state.ReadinessScore;

/** Projects fitness and fatigue over the planned days and suggests changes where they collide. */
@Service
@RequiredArgsConstructor
public class PlanProjectionService {

    private final Clock clock;
    private final TrainingPlanRepository trainingPlanRepository;
    private final DailyMetricRepository dailyMetricRepository;
    private final CoachMemoryService coachMemoryService;

    /** One future day: the projected load and, when it helps, a suggested change of its plan. */
    record PlannedDay(TrainingDayProjectionDto projection, TrainingAdjustmentSuggestionDto adjustment) {
    }

    /** CTL/ATL/TSB and a suggested change for every day after today, up to the first plan without a known load. */
    Map<LocalDate, PlannedDay> project(
            LocalDate from,
            LocalDate to,
            List<TrainingPlan> displayedPlans,
            CoachMemorySummaryDto coachMemory) {
        LocalDate today = LocalDate.now(clock);
        if (!to.isAfter(today)) {
            return Map.of();
        }

        LocalDate projectionStart = today.plusDays(1);
        List<TrainingPlan> projectionPlans = from.isAfter(today)
                ? trainingPlanRepository.findByDateRange(today, to)
                : displayedPlans;

        Map<LocalDate, List<TrainingPlan>> planByDate = projectionPlans.stream().collect(Collectors.groupingBy(TrainingPlan::getDate));

        // yesterday stands in only until today is rolled up; a rolled-up day without CTL is an unknown day (DECISIONS)
        LocalDate fallback = dailyMetricRepository.findNumericValue(today, "training_load_coverage").isPresent() ? today : today.minusDays(1);
        BigDecimal ctlValue = dailyMetricRepository.findNumericValue(today, "ctl")
                .or(() -> dailyMetricRepository.findNumericValue(fallback, "ctl"))
                .orElse(null);
        BigDecimal atlValue = dailyMetricRepository.findNumericValue(today, "atl")
                .or(() -> dailyMetricRepository.findNumericValue(fallback, "atl"))
                .orElse(null);
        if (ctlValue == null || atlValue == null) return Map.of();

        double ctl = ctlValue.doubleValue();
        double atl = atlValue.doubleValue();
        // before today's ride, today's stored CTL/ATL count today as a rest day: replay today with its plan instead
        boolean rodeToday = dailyMetricRepository.findNumericValue(today, "daily_tss").filter(tss -> tss.signum() > 0).isPresent();
        Optional<BigDecimal> yesterdayCtl = dailyMetricRepository.findNumericValue(today.minusDays(1), "ctl");
        Optional<BigDecimal> yesterdayAtl = dailyMetricRepository.findNumericValue(today.minusDays(1), "atl");
        if (!rodeToday && yesterdayCtl.isPresent() && yesterdayAtl.isPresent()) {
            double todayTss = planByDate.getOrDefault(today, List.of()).stream().filter(p -> p.getStatus() != TrainingPlanStatus.SKIPPED)
                    .map(TrainingPlan::getPlannedTss).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).sum();
            ctl = CtlAtlTsbCalculator.nextCtl(yesterdayCtl.get().doubleValue(), todayTss);
            atl = CtlAtlTsbCalculator.nextAtl(yesterdayAtl.get().doubleValue(), todayTss);
        }
        // the day before the projection counts too: a hard day today followed by a hard plan tomorrow can SHIFT
        TrainingPlan previousPlanned = activePlan(planByDate.getOrDefault(projectionStart.minusDays(1), List.of()))
                .filter(p -> p.getPlannedTss() != null && p.getPlannedTss().signum() > 0).orElse(null);
        Map<LocalDate, PlannedDay> result = new LinkedHashMap<>();

        for (LocalDate date = projectionStart; !date.isAfter(to); date = date.plusDays(1)) {
            List<TrainingPlan> dailyPlans = planByDate.getOrDefault(date, List.of());
            // a SKIPPED plan gets no suggestion: it will not be ridden
            TrainingPlan plan = activePlan(dailyPlans).orElse(null);
            if (dailyPlans.stream().anyMatch(p -> p.getStatus() != TrainingPlanStatus.SKIPPED && p.getPlannedTss() == null)) break;
            double plannedTss = dailyPlans.stream().filter(p -> p.getStatus() != TrainingPlanStatus.SKIPPED)
                    .map(TrainingPlan::getPlannedTss).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).sum();
            double projectedTsb = ctl - atl;
            double projectedCtl = CtlAtlTsbCalculator.nextCtl(ctl, plannedTss);
            double projectedAtl = CtlAtlTsbCalculator.nextAtl(atl, plannedTss);
            // the morning of that day, like TSB
            int projectedReadiness = ReadinessScore.rounded(ctl, atl, projectedTsb);
            DayTypeClassifier.DayType projectedDayType = DayTypeClassifier.classify(projectedReadiness, projectedTsb, ctl, atl);

            TrainingDayProjectionDto projection = TrainingDayProjectionDto.builder()
                    .plannedTss(round(plannedTss))
                    .projectedCtl(round(projectedCtl))
                    .projectedAtl(round(projectedAtl))
                    .projectedTsb(round(projectedTsb))
                    .projectedReadiness(projectedReadiness)
                    .dayType(projectedDayType.type())
                    .dayLabel(projectedDayType.label())
                    .build();

            TrainingAdjustmentSuggestionDto adjustment = buildAdjustmentSuggestion(
                    date, plan, previousPlanned, projectedTsb, projectedReadiness, coachMemory);

            result.put(date, new PlannedDay(projection, adjustment));

            if (plan != null && plannedTss > 0) {
                previousPlanned = plan;
            }
            ctl = projectedCtl;
            atl = projectedAtl;
        }
        return result;
    }

    private static Optional<TrainingPlan> activePlan(List<TrainingPlan> plans) {
        return plans.stream().filter(p -> p.getStatus() != TrainingPlanStatus.SKIPPED).findFirst();
    }

    private TrainingAdjustmentSuggestionDto buildAdjustmentSuggestion(
            LocalDate date,
            TrainingPlan currentPlan,
            TrainingPlan previousPlanned,
            double projectedTsb,
            int projectedReadiness,
            CoachMemorySummaryDto coachMemory) {
        if (currentPlan == null || currentPlan.getPlannedTss() == null || currentPlan.getPlannedTss().compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        if (projectedTsb < -25 && currentPlan.getPlannedTss().compareTo(BigDecimal.valueOf(80)) >= 0) {
            return buildAdjustmentSuggestion(
                    "LIGHTEN",
                    Lang.of("Zdejmij intensywność", "Lower the intensity"),
                    Lang.of("Prognozowany TSB jest bardzo niski. Zamień ten dzień na tlen albo skróć akcent o 20-30%.", "The projected TSB is very low. Swap this day for endurance or shorten the hard part by 20–30%."),
                    coachMemory);
        }
        if (projectedReadiness < 35 && currentPlan.getPlannedTss().compareTo(BigDecimal.valueOf(60)) >= 0) {
            return buildAdjustmentSuggestion(
                    "RECOVER",
                    Lang.of("Włóż dzień regeneracyjny", "Add a recovery day"),
                    Lang.of("Świeżość spada za mocno. Warto wstawić lekki spin lub pełne wolne zamiast kolejnego bodźca.", "Freshness drops too much. An easy spin or a full day off is better than another hard session."),
                    coachMemory);
        }
        if (previousPlanned != null
                && isHardDay(previousPlanned)
                && isHardDay(currentPlan)
                && ChronoUnit.DAYS.between(previousPlanned.getDate(), date) == 1) {
            return buildAdjustmentSuggestion(
                    "SHIFT",
                    Lang.of("Rozbij dwa mocne dni", "Split two hard days"),
                    Lang.of("Dwa ciężkie dni pod rząd pogorszą świeżość. Przesuń ten akcent albo zamień go na spokojny tlen.", "Two hard days in a row will cost freshness. Move this session or swap it for easy endurance."),
                    coachMemory);
        }
        return null;
    }

    private TrainingAdjustmentSuggestionDto buildAdjustmentSuggestion(
            String type,
            String title,
            String description,
            CoachMemorySummaryDto coachMemory) {
        return TrainingAdjustmentSuggestionDto.builder()
                .type(type)
                .title(title)
                .description(description)
                .memoryHint(coachMemoryService.hintFor(type, coachMemory))
                .build();
    }

    private boolean isHardDay(TrainingPlan plan) {
        if (plan.getPlannedTss() == null) {
            return false;
        }
        if (plan.getPlannedTss().compareTo(BigDecimal.valueOf(80)) >= 0) {
            return true;
        }
        if (plan.getPlannedType() == null) {
            return false;
        }
        return Set.of("THRESHOLD", "VO2MAX", "ANAEROBIC", "SWEET_SPOT").contains(plan.getPlannedType());
    }

    private BigDecimal round(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
