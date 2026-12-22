package pl.strava.analizator.ai.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.domain.Facts;
import pl.strava.analizator.ai.domain.Judgements;
import pl.strava.analizator.ai.domain.PolishNames;
import pl.strava.analizator.application.ActivityLoadService;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.SportTypes;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.TrainingStateRepository;
import pl.strava.analizator.domain.state.DailyTrainingState;
import pl.strava.analizator.domain.vo.DateRange;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.port.FormScoreRepository;

/** Facts for the morning of a day. That day's own rides are left out, so one text serves the whole day. */
@Component
@RequiredArgsConstructor
public class DayFacts {

    /** An older training state or day form says nothing about today. */
    private static final int MAX_AGE_DAYS = 7;
    static final double MIN_FORM_CONFIDENCE = 0.5;

    private final ActivityReadRepository activities;
    private final ActivityMetricRepository activityMetrics;
    private final ActivityTrainingEffectRepository effects;
    private final DailyMetricRepository dailyMetrics;
    private final TrainingStateRepository states;
    private final FormScoreRepository forms;
    private final TrainingPlanRepository plans;
    private final Clock clock;

    /** Empty without a ride in the last year or without yesterday's load: there is nothing to explain. */
    public Optional<String> of(LocalDate day) {
        List<ActivityCoreView> rides = activities.findCoresBetween(startOf(day.minusYears(1)), startOf(day).minusNanos(1)).stream()
                .filter(activity -> SportTypes.isCycling(activity.getSportType())).toList();
        if (rides.isEmpty() || dailyMetrics.findNumericValue(day.minusDays(1), MetricNames.TSB).isEmpty()) {
            return Optional.empty();
        }
        Facts facts = new Facts()
                .add("Data", day)
                .add("Dzień tygodnia", day.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.forLanguageTag("pl")))
                .section("Obciążenie", section -> addLoad(section, day, rides))
                .section("Ostatni przejazd", section -> addLastRide(section, day, rides.get(0)));
        states.findLatest().filter(state -> recent(state.date(), day))
                .ifPresent(state -> facts.section("Stan treningowy", section -> addState(section, day, state)));
        forms.findDailyScores(day.minusDays(MAX_AGE_DAYS), day).stream()
                .filter(form -> form.date().isBefore(day)).reduce((earlier, later) -> later)
                .filter(form -> form.confidence() >= MIN_FORM_CONFIDENCE)
                .ifPresent(form -> facts.section("Forma dnia (prędkość na znanych odcinkach)", section -> addForm(section, day, form)));
        List<TrainingPlan> planned = plans.findByDateRange(day, day);
        if (planned.isEmpty()) {
            facts.add("Zaplanowany trening", "brak"); // without the word the model invents a plan
        }
        planned.forEach(plan -> facts.section("Zaplanowany trening", section -> section
                .add("Typ", PolishNames.session(plan.getPlannedType()))
                .add("Opis", plan.getPlannedDescription())
                .add("Czas (min)", plan.getPlannedDurationMin())
                .add("TSS", plan.getPlannedTss(), 0)));
        return Optional.of(facts.toString());
    }

    private void addLoad(Facts facts, LocalDate day, List<ActivityCoreView> rides) {
        LocalDate yesterday = day.minusDays(1);
        Double tsb = dailyMetrics.findNumericValue(yesterday, MetricNames.TSB).map(BigDecimal::doubleValue).orElse(null);
        Map<LocalDate, BigDecimal> tss = dailyMetrics.findNumericSeries("daily_tss", DateRange.of(day.minusDays(28), yesterday));
        double week = sum(tss, day.minusDays(7));
        double usualWeek = sum(tss, day.minusDays(28)) / 4;
        facts.add("Kondycja (CTL)", dailyMetrics.findNumericValue(yesterday, MetricNames.CTL).orElse(null), 0)
                .add("Zmęczenie (ATL)", dailyMetrics.findNumericValue(yesterday, MetricNames.ATL).orElse(null), 0)
                .add("Świeżość (TSB)", tsb, 0)
                .add("Ocena świeżości (TSB)", Judgements.freshness(tsb))
                .add("TSS wczoraj", tss.getOrDefault(yesterday, BigDecimal.ZERO), 0)
                .add("TSS z ostatnich 7 dni", week, 0)
                .add("Średni tygodniowy TSS z 28 dni", usualWeek, 0)
                .add("Ocena obciążenia z 7 dni względem zwykłego tygodnia", Judgements.againstUsual(week, usualWeek))
                .add("Liczba przejazdów w ostatnich 7 dniach", rides.stream().filter(ride -> daysAgo(dateOf(ride), day) <= 7).count());
    }

    private void addLastRide(Facts facts, LocalDate day, ActivityCoreView ride) {
        facts.add("Ile dni temu", daysAgo(dateOf(ride), day))
                .add("Czas (min)", ride.getMovingTimeSec() == null ? null : ride.getMovingTimeSec() / 60.0, 0)
                .add("TSS", new ActivityLoadService(activityMetrics).getCoreLoads(List.of(ride)).get(ride.getId()), 0)
                .add("Główny efekt treningu", effects.findByActivityId(ride.getId())
                        .map(ActivityTrainingEffect::getPrimaryBenefit).map(PolishNames::session).orElse(null));
    }

    private static void addState(Facts facts, LocalDate day, DailyTrainingState state) {
        facts.add("Ile dni temu", daysAgo(state.date(), day))
                .add("Stan", PolishNames.state(state.state()))
                .add("Koszt sercowy (uderzenia/min ponad oczekiwane dla tej mocy)", state.cardiacCostEwma(), 1)
                .add("Forma moc/tętno vs baza (%)", percent(state.formEwma()), 1)
                .add("Powody", PolishNames.reasons(state.reasons()));
    }

    private static void addForm(Facts facts, LocalDate day, DailyFormScore form) {
        facts.add("Ile dni temu", daysAgo(form.date(), day))
                .add("Ocena formy", PolishNames.formClass(form.formClass()))
                .add("Indeks formy (%)", percent(form.formIndex()), 1)
                .add("Trend formy (%)", percent(form.trend()), 1)
                .add("Pewność (%)", form.confidence() * 100, 0);
    }

    /** Form is stored as a log ratio. */
    static Double percent(Double logRatio) {
        return logRatio == null ? null : (Math.exp(logRatio) - 1) * 100;
    }

    private static double sum(Map<LocalDate, BigDecimal> tss, LocalDate from) {
        return tss.entrySet().stream().filter(entry -> !entry.getKey().isBefore(from)).mapToDouble(entry -> entry.getValue().doubleValue()).sum();
    }

    private static boolean recent(LocalDate date, LocalDate day) {
        return date.isBefore(day) && daysAgo(date, day) <= MAX_AGE_DAYS;
    }

    private static long daysAgo(LocalDate date, LocalDate day) {
        return ChronoUnit.DAYS.between(date, day);
    }

    private LocalDate dateOf(ActivityCoreView ride) {
        return ride.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
    }

    private OffsetDateTime startOf(LocalDate day) {
        return day.atStartOfDay(clock.getZone()).toOffsetDateTime();
    }
}
