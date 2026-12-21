package pl.strava.analizator.application;

import pl.strava.analizator.domain.state.DayTypeClassifier;
import pl.strava.analizator.domain.state.ReadinessScore;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.application.dto.CalendarActivitySummaryDto;
import pl.strava.analizator.application.dto.TrainingAdjustmentSuggestionDto;
import pl.strava.analizator.application.dto.CalendarDayDto;
import pl.strava.analizator.application.dto.CalendarSessionDto;
import pl.strava.analizator.application.dto.CoachMemoryPreferenceDto;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.CreateTrainingPlanRequest;
import pl.strava.analizator.application.dto.RecordAdjustmentFeedbackRequest;
import pl.strava.analizator.application.dto.TrainingDayProjectionDto;
import pl.strava.analizator.application.dto.TrainingExecutionAssessmentDto;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.AdjustmentFeedbackDecision;
import pl.strava.analizator.domain.model.TrainingAdjustmentFeedback;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.TrainingSessionRole;
import pl.strava.analizator.domain.model.TrainingSessionRoleResolver;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.TrainingAdjustmentFeedbackRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@Service
@RequiredArgsConstructor
public class TrainingPlanService {

    private final java.time.Clock clock;

    private final TrainingPlanRepository trainingPlanRepository;
    private final pl.strava.analizator.domain.port.WorkoutExecutionRepository executionRepository;
    private final WorkoutTemplateRepository workoutTemplateRepository;
    private final ActivityRepository activityRepository;
    private final ActivityMetricRepository activityMetricRepository;
    private final AthleteProfileRepository athleteProfileRepository;
    private final DailyMetricRepository dailyMetricRepository;
    private final TrainingAdjustmentFeedbackRepository trainingAdjustmentFeedbackRepository;

    // Mon=0%, Tue=15%, Wed=20%, Thu=0%, Fri=15%, Sat=30%, Sun=20%
    static final double[] DEFAULT_DAY_WEIGHTS = {0.0, 0.15, 0.20, 0.0, 0.15, 0.30, 0.20};
    private static final int COACH_MEMORY_LOOKBACK_DAYS = 120;
    private static final int COACH_MEMORY_MIN_SIGNALS = 2;
    private static final double COACH_MEMORY_CLEAR_PREFERENCE = 0.65;

    private static final Set<WorkoutCategory> HARD_CATEGORIES = EnumSet.of(
            WorkoutCategory.THRESHOLD, WorkoutCategory.VO2MAX, WorkoutCategory.ANAEROBIC);


    private static final Set<WorkoutCategory> RECOVERY_CATEGORIES = EnumSet.of(
            WorkoutCategory.RECOVERY, WorkoutCategory.ENDURANCE);

    private static final Set<WorkoutCategory> TEMPO_BLOCK_CATEGORIES = EnumSet.of(
            WorkoutCategory.TEMPO, WorkoutCategory.SWEET_SPOT, WorkoutCategory.ENDURANCE);

    private static final Set<WorkoutCategory> THRESHOLD_BLOCK_CATEGORIES = EnumSet.of(
            WorkoutCategory.THRESHOLD, WorkoutCategory.SWEET_SPOT, WorkoutCategory.ENDURANCE);

    private static final Set<WorkoutCategory> VO2_BLOCK_CATEGORIES = EnumSet.of(
            WorkoutCategory.VO2MAX, WorkoutCategory.ANAEROBIC, WorkoutCategory.ENDURANCE);

    public List<TrainingPlanDto> getPlans(LocalDate from, LocalDate to) {
        List<TrainingPlan> plans = trainingPlanRepository.findByDateRange(from, to);
        return plans.stream()
                .map(this::toDto)
                .toList();
    }

    public TrainingPlanDto createPlan(CreateTrainingPlanRequest request) {
        String plannedType = request.getPlannedType();
        BigDecimal plannedTss = request.getPlannedTss();
        Integer plannedDurationMin = request.getPlannedDurationMin();
        String plannedDescription = request.getPlannedDescription();
        WorkoutTemplate template = null;

        if (request.getWorkoutTemplateId() != null) {
            template = workoutTemplateRepository.findById(request.getWorkoutTemplateId())
                    .orElseThrow(() -> new NotFoundException(
                            "Workout template not found: " + request.getWorkoutTemplateId()));
            if (plannedType == null) {
                plannedType = template.getCategory().name();
            }
            if (plannedTss == null) {
                plannedTss = template.getTargetTss();
            }
            if (plannedDurationMin == null) {
                plannedDurationMin = template.getTargetDurationMin();
            }
            if (plannedDescription == null) {
                plannedDescription = template.getName();
            }
        }

        AthleteProfile thresholds = athleteProfileRepository.findFirst().orElse(null);
        List<WorkoutStep> snapshotSteps = request.getScaledSteps() != null
                ? request.getScaledSteps().stream().map(pl.strava.analizator.application.dto.WorkoutStepInputDto::toDomain).toList()
                : template != null && template.getSteps() != null
                        ? List.copyOf(new ArrayList<>(template.getSteps())) : List.of();

        if (request.getScaledSteps() != null && request.getPlannedTss() == null) {
            // a scaled workout's load is its own, not the template's
            BigDecimal scaledTss = WorkoutTemplateService.stepsTss(snapshotSteps);
            if (scaledTss != null) plannedTss = scaledTss;
        }

        TrainingPlan plan = TrainingPlan.builder()
                .date(request.getDate())
                .plannedType(plannedType)
                .plannedTss(plannedTss)
                .plannedDurationMin(plannedDurationMin)
                .plannedDescription(plannedDescription)
                .programId(request.getProgramId())
                .workoutTemplateId(request.getWorkoutTemplateId())
                .workoutTemplateRevisionId(template != null ? template.getRevisionId() : null)
                .workoutTemplateRevision(template != null ? template.getRevision() : null)
                .workoutNameSnapshot(template != null ? template.getName() : plannedDescription)
                .workoutStepsSnapshot(snapshotSteps)
                .ftpWatts(thresholds != null && thresholds.getFtpWatts() != null
                        ? thresholds.getFtpWatts().intValue() : null)
                .lthrBpm(thresholds != null && thresholds.getLthrBpm() != null
                        ? thresholds.getLthrBpm().intValue() : null)
                .maxHrBpm(thresholds != null && thresholds.getMaxHrBpm() != null
                        ? thresholds.getMaxHrBpm().intValue() : null)
                .restingHrBpm(thresholds != null && thresholds.getRestingHrBpm() != null
                        ? thresholds.getRestingHrBpm().intValue() : null)
                .deliveryMethod("ON_DEVICE")
                .deliveryStatus("READY")
                .activityMatchStatus("UNMATCHED")
                .status(TrainingPlanStatus.PLANNED)
                .notes(request.getNotes())
                .build();

        TrainingPlan saved = trainingPlanRepository.save(plan);
        return toDto(saved);
    }

    public void deletePlan(UUID id) {
        trainingPlanRepository.deleteById(id);
    }

    @Transactional
    public void updateStatus(UUID id, TrainingPlanStatus status) {
        trainingPlanRepository.updateStatus(id, status);
    }

    @Transactional
    public void recordAdjustmentFeedback(RecordAdjustmentFeedbackRequest request) {
        if (request == null || request.getDate() == null || request.getSuggestionType() == null || request.getFeedback() == null) {
            throw new IllegalArgumentException("Adjustment feedback requires date, suggestionType, and feedback.");
        }

        // one answer per suggestion: a second click changes it instead of counting twice in the coach memory
        UUID existing = trainingAdjustmentFeedbackRepository.findByDateBetween(request.getDate(), request.getDate()).stream()
                .filter(f -> f.getSuggestionType().equals(request.getSuggestionType())
                        && java.util.Objects.equals(f.getPlanId(), request.getPlanId()))
                .map(TrainingAdjustmentFeedback::getId).findFirst().orElse(null);
        trainingAdjustmentFeedbackRepository.save(TrainingAdjustmentFeedback.builder()
                .id(existing)
                .date(request.getDate())
                .planId(request.getPlanId())
                .suggestionType(request.getSuggestionType())
                .suggestionTitle(request.getSuggestionTitle())
                .decision(AdjustmentFeedbackDecision.valueOf(request.getFeedback()))
                .createdAt(OffsetDateTime.now(ZoneOffset.UTC))
                .build());
    }

    public CoachMemorySummaryDto getCoachMemory() {
        List<TrainingAdjustmentFeedback> feedback = Optional.ofNullable(trainingAdjustmentFeedbackRepository.findByCreatedAtAfter(
                        OffsetDateTime.now(ZoneOffset.UTC).minusDays(COACH_MEMORY_LOOKBACK_DAYS)))
                .orElse(List.of());
        if (feedback.isEmpty()) {
            return CoachMemorySummaryDto.builder()
                    .headline("Planner dopiero uczy się twoich korekt.")
                    .coachNote("Brak zapisanej historii decyzji dla sugestii planera.")
                    .preferences(List.of())
                    .build();
        }

        List<CoachMemoryPreferenceDto> preferences = feedback.stream()
                .collect(Collectors.groupingBy(TrainingAdjustmentFeedback::getSuggestionType))
                .entrySet().stream()
                .map(entry -> toCoachMemoryPreference(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparingInt(this::feedbackCount).reversed()
                        .thenComparing(CoachMemoryPreferenceDto::getSuggestionType))
                .toList();

        return CoachMemorySummaryDto.builder()
                .headline(buildCoachMemoryHeadline(preferences))
                .coachNote(buildCoachMemoryNote(preferences))
                .preferences(preferences)
                .build();
    }

    public List<CalendarDayDto> getCalendarView(LocalDate from, LocalDate to) {
        List<TrainingPlan> plans = trainingPlanRepository.findByDateRange(from, to);
        List<Activity> activities = activityRepository.findByStartedAtBetween(
                from.atStartOfDay(clock.getZone()).toOffsetDateTime(),
                to.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime());
        CoachMemorySummaryDto coachMemory = getCoachMemory();
        Map<LocalDate, List<TrainingPlan>> plansByDate = plans.stream()
                .collect(Collectors.groupingBy(TrainingPlan::getDate, LinkedHashMap::new, Collectors.toList()));
        Map<LocalDate, List<Activity>> activitiesByDate = activities.stream()
                .collect(Collectors.groupingBy(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()));
        Map<LocalDate, ProjectionContext> projections = buildProjections(from, to, plans, coachMemory);
        // a suggestion the rider already answered is not shown again
        Set<String> answered = trainingAdjustmentFeedbackRepository.findByDateBetween(from, to).stream()
                .map(f -> f.getDate() + "|" + f.getSuggestionType()).collect(Collectors.toSet());
        List<UUID> ids = activities.stream().map(Activity::getId).toList();
        Map<UUID, BigDecimal> tss = new HashMap<>(new ActivityLoadService(activityMetricRepository).getLoads(activities));
        Set<UUID> linkedIds = linkedActivityIds(plans);
        List<CalendarDayDto> result = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            List<TrainingPlan> dailyPlans = plansByDate.getOrDefault(date, List.of());
            List<Activity> dailyActivities = activitiesByDate.getOrDefault(date, List.of());
            List<CalendarSessionDto> sessions = new ArrayList<>();
            for (TrainingPlan plan : dailyPlans) {
                // A date alone cannot match one recording to several scheduled sessions.
                Activity actual = plan.getActualActivityId() != null || dailyPlans.size() == 1
                        ? resolveCalendarActivity(plan, activitiesByDate, linkedIds) : null;
                // a linked ride outside the range (ridden after the last fetched day) has no load in the batch yet
                if (actual != null && !tss.containsKey(actual.getId())) {
                    tss.putAll(new ActivityLoadService(activityMetricRepository).getLoads(List.of(actual)));
                }
                CalendarActivitySummaryDto summary = actual != null ? calendarSummary(actual, tss.get(actual.getId())) : null;
                Double ratio = summary != null && summary.getTss() != null && plan.getPlannedTss() != null
                        && plan.getPlannedTss().signum() > 0
                        ? summary.getTss().divide(plan.getPlannedTss(), 4, RoundingMode.HALF_UP).doubleValue() * 100 : null;
                // Reading the calendar must not replace an immutable scheduled snapshot.
                sessions.add(CalendarSessionDto.builder().planned(toDto(plan)).actual(summary).compliance(ratio)
                        .execution(assessExecution(plan, actual, summary, ratio)).build());
            }
            CalendarSessionDto first = sessions.isEmpty() ? null : sessions.getFirst();
            ProjectionContext projection = projections.get(date);
            CalendarActivitySummaryDto single = dailyActivities.size() == 1
                    ? calendarSummary(dailyActivities.getFirst(), tss.get(dailyActivities.getFirst().getId())) : null;
            result.add(CalendarDayDto.builder().date(date).sessions(sessions)
                    .activities(dailyActivities.stream().map(a -> calendarSummary(a, tss.get(a.getId()))).toList())
                    .planned(first != null ? first.getPlanned() : null)
                    .actual(first != null ? first.getActual() : single)
                    .compliance(first != null ? first.getCompliance() : null)
                    .execution(first != null ? first.getExecution() : null)
                    .projection(projection != null ? projection.projection() : null)
                    .adjustment(projection != null && projection.adjustment() != null
                            && !answered.contains(date + "|" + projection.adjustment().getType()) ? projection.adjustment() : null).build());
        }
        return result;
    }

    private CalendarActivitySummaryDto calendarSummary(Activity activity, BigDecimal tss) {
        return CalendarActivitySummaryDto.builder().id(activity.getId()).name(activity.getName()).sportType(activity.getSportType())
                .durationMin(activity.getMovingTimeSec() != null ? activity.getMovingTimeSec() / 60 : null)
                .distanceKm(activity.getDistanceM() != null ? activity.getDistanceM().divide(BigDecimal.valueOf(1000), 2, RoundingMode.HALF_UP) : null)
                .tss(tss).build();
    }

    /**
     * The ride of a plan: the linked one wherever it falls (a plan may be ridden on another day), else the one
     * unlinked bike ride of the plan's day; a ride linked to another plan, also one outside the fetched range
     * (plans are linked only together with their run), is never borrowed by the date fallback, nor is a walk or a run.
     */
    private Activity resolveCalendarActivity(TrainingPlan plan, Map<LocalDate, List<Activity>> activitiesByDate, Set<UUID> linkedIds) {
        if (plan.getActualActivityId() != null) {
            return activitiesByDate.values().stream().flatMap(List::stream)
                    .filter(activity -> plan.getActualActivityId().equals(activity.getId()))
                    .findFirst()
                    .or(() -> activityRepository.findById(plan.getActualActivityId()))
                    .orElse(null);
        }
        List<Activity> unlinked = activitiesByDate.getOrDefault(plan.getDate(), List.of()).stream()
                .filter(Activity::isCycling)
                .filter(activity -> !linkedIds.contains(activity.getId()) && !executionRepository.isActivityLinked(activity.getId()))
                .toList();
        return unlinked.size() == 1 ? unlinked.getFirst() : null;
    }

    private static Set<UUID> linkedActivityIds(Collection<TrainingPlan> plans) {
        return plans.stream().map(TrainingPlan::getActualActivityId).filter(Objects::nonNull).collect(Collectors.toSet());
    }

    private TrainingPlanDto toDto(TrainingPlan plan) {
        String templateName = plan.getWorkoutNameSnapshot();
        if (templateName == null && plan.getWorkoutTemplateId() != null) {
            templateName = workoutTemplateRepository.findById(plan.getWorkoutTemplateId())
                    .map(WorkoutTemplate::getName)
                    .orElse(null);
        }
        return TrainingPlanDto.fromDomain(plan, templateName, resolveTrainingRole(plan).name());
    }

    private TrainingSessionRole resolveTrainingRole(TrainingPlan plan) {
        return TrainingSessionRoleResolver.fromPlan(plan);
    }

    private TrainingSessionRole resolveTrainingRole(WorkoutCategory category, Integer durationMin) {
        return TrainingSessionRoleResolver.fromCategory(category, durationMin);
    }

    private Map<LocalDate, ProjectionContext> buildProjections(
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
                    .map(TrainingPlan::getPlannedTss).filter(java.util.Objects::nonNull).mapToDouble(BigDecimal::doubleValue).sum();
            ctl = CtlAtlTsbCalculator.nextCtl(yesterdayCtl.get().doubleValue(), todayTss);
            atl = CtlAtlTsbCalculator.nextAtl(yesterdayAtl.get().doubleValue(), todayTss);
        }
        // the day before the projection counts too: a hard day today followed by a hard plan tomorrow can SHIFT
        TrainingPlan previousPlanned = activePlan(planByDate.getOrDefault(projectionStart.minusDays(1), List.of()))
                .filter(p -> p.getPlannedTss() != null && p.getPlannedTss().signum() > 0).orElse(null);
        Map<LocalDate, ProjectionContext> result = new LinkedHashMap<>();

        for (LocalDate date = projectionStart; !date.isAfter(to); date = date.plusDays(1)) {
            List<TrainingPlan> dailyPlans = planByDate.getOrDefault(date, List.of());
            // a SKIPPED plan gets no suggestion: it will not be ridden
            TrainingPlan plan = activePlan(dailyPlans).orElse(null);
            if (dailyPlans.stream().anyMatch(p -> p.getStatus() != TrainingPlanStatus.SKIPPED && p.getPlannedTss() == null)) break;
            double plannedTss = dailyPlans.stream().filter(p -> p.getStatus() != TrainingPlanStatus.SKIPPED)
                    .map(TrainingPlan::getPlannedTss).filter(java.util.Objects::nonNull).mapToDouble(BigDecimal::doubleValue).sum();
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

            result.put(date, new ProjectionContext(projection, adjustment));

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
                    "Zdejmij intensywność",
                    "Prognozowany TSB jest bardzo niski. Zamień ten dzień na tlen albo skróć akcent o 20-30%.",
                    coachMemory);
        }
        if (projectedReadiness < 35 && currentPlan.getPlannedTss().compareTo(BigDecimal.valueOf(60)) >= 0) {
            return buildAdjustmentSuggestion(
                    "RECOVER",
                    "Włóż dzień regeneracyjny",
                    "Świeżość spada za mocno. Warto wstawić lekki spin lub pełne wolne zamiast kolejnego bodźca.",
                    coachMemory);
        }
        if (previousPlanned != null
                && isHardDay(previousPlanned)
                && isHardDay(currentPlan)
                && ChronoUnit.DAYS.between(previousPlanned.getDate(), date) == 1) {
            return buildAdjustmentSuggestion(
                    "SHIFT",
                    "Rozbij dwa mocne dni",
                    "Dwa ciężkie dni pod rząd pogorszą świeżość. Przesuń ten akcent albo zamień go na spokojny tlen.",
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
                .memoryHint(buildAdjustmentMemoryHint(type, coachMemory))
                .build();
    }

    private String buildAdjustmentMemoryHint(String suggestionType, CoachMemorySummaryDto coachMemory) {
        if (coachMemory == null || coachMemory.getPreferences() == null) {
            return null;
        }
        CoachMemoryPreferenceDto preference = coachMemory.getPreferences().stream()
                .filter(candidate -> suggestionType.equals(candidate.getSuggestionType()))
                .findFirst()
                .orElse(null);
        if (preference == null || feedbackCount(preference) < COACH_MEMORY_MIN_SIGNALS) {
            return null;
        }
        if (preference.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return "Pamięć coacha: zwykle akceptujesz takie korekty — " + preference.getGuidance();
        }
        if (preference.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return "Pamięć coacha: zwykle odrzucasz taki ruch — " + preference.getGuidance();
        }
        return "Pamięć coacha: przy tej korekcie decyzje są mieszane.";
    }

    private CoachMemoryPreferenceDto toCoachMemoryPreference(String suggestionType, List<TrainingAdjustmentFeedback> feedback) {
        int accepted = (int) feedback.stream()
                .filter(entry -> entry.getDecision() == AdjustmentFeedbackDecision.ACCEPTED)
                .count();
        int rejected = feedback.size() - accepted;
        double acceptanceRate = feedback.isEmpty() ? 0.0 : (double) accepted / feedback.size();
        return CoachMemoryPreferenceDto.builder()
                .suggestionType(suggestionType)
                .acceptedCount(accepted)
                .rejectedCount(rejected)
                .acceptanceRate(round(acceptanceRate * 100.0).doubleValue() / 100.0)
                .guidance(buildCoachMemoryGuidance(suggestionType, acceptanceRate))
                .build();
    }

    private String buildCoachMemoryHeadline(List<CoachMemoryPreferenceDto> preferences) {
        CoachMemoryPreferenceDto strongest = preferences.stream().findFirst().orElse(null);
        if (strongest == null || feedbackCount(strongest) < COACH_MEMORY_MIN_SIGNALS) {
            return "Planner dopiero łapie twoje wzorce decyzji.";
        }
        if (strongest.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return strongest.getSuggestionType() + " zwykle przechodzi bez tarcia.";
        }
        if (strongest.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return strongest.getSuggestionType() + " zwykle odbija się od twojej decyzji.";
        }
        return "Pamięć korekt jest jeszcze mieszana.";
    }

    private String buildCoachMemoryNote(List<CoachMemoryPreferenceDto> preferences) {
        List<String> highlights = preferences.stream()
                .filter(preference -> feedbackCount(preference) >= COACH_MEMORY_MIN_SIGNALS)
                .map(preference -> {
                    if (preference.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
                        return preference.getSuggestionType() + " zwykle akceptowany";
                    }
                    if (preference.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
                        return preference.getSuggestionType() + " częściej odrzucany";
                    }
                    return preference.getSuggestionType() + " nadal bez jasnego wzorca";
                })
                .limit(3)
                .toList();
        if (highlights.isEmpty()) {
            return "Brakuje jeszcze powtarzalnych decyzji, żeby mocniej personalizować korekty.";
        }
        return String.join(". ", highlights) + ".";
    }

    private String buildCoachMemoryGuidance(String suggestionType, double acceptanceRate) {
        if (acceptanceRate >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return switch (suggestionType) {
                case "LIGHTEN" -> "najpierw tniesz koszt zamiast kasować bodziec.";
                case "SHIFT" -> "lepiej działa przesunięcie bodźca niż jazda na siłę.";
                case "RECOVER" -> "regeneracja zwykle ratuje kolejny ważny dzień.";
                case "AUTO_SWAP" -> "równoważny wariant dnia zwykle ci pasuje.";
                case "TAPER" -> "ochrona świeżości przed ważnym terminem zwykle się broni.";
                default -> "ten typ korekty zwykle dobrze trafia.";
            };
        }
        if (acceptanceRate <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return switch (suggestionType) {
                case "LIGHTEN" -> "częściej bronisz pełnego bodźca albo wolisz przesunięcie.";
                case "SHIFT" -> "rzadko przesuwasz akcent, więc potrzebna jest mocniejsza alternatywa na dziś.";
                case "RECOVER" -> "pełne odpuszczenie rzadko jest twoim pierwszym wyborem.";
                case "AUTO_SWAP" -> "automat warto traktować jako awaryjne obejście, nie domyślny ruch.";
                case "TAPER" -> "zwykle chcesz jeszcze podtrzymać rytm zamiast mocno odcinać koszt.";
                default -> "ten typ korekty wymaga lepszego uzasadnienia.";
            };
        }
        return "przy tym ruchu decyzje są jeszcze mieszane.";
    }

    private int feedbackCount(CoachMemoryPreferenceDto preference) {
        return preference.getAcceptedCount() + preference.getRejectedCount();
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

    private record ProjectionContext(
            TrainingDayProjectionDto projection,
            TrainingAdjustmentSuggestionDto adjustment) {
    }

    double[] computeDayWeights(List<DayOfWeek> trainingDays) {
        return computeDayWeights(trainingDays, DayOfWeek.SATURDAY);
    }

    double[] computeDayWeights(List<DayOfWeek> trainingDays, DayOfWeek preferredLongRideDay) {
        double[] weights = new double[7];
        for (DayOfWeek day : trainingDays) {
            weights[day.getValue() - 1] = DEFAULT_DAY_WEIGHTS[day.getValue() - 1];
            if (weights[day.getValue() - 1] == 0.0) {
                weights[day.getValue() - 1] = 0.15;
            }
        }
        if (preferredLongRideDay == DayOfWeek.SUNDAY
                && weights[DayOfWeek.SATURDAY.getValue() - 1] > 0
                && weights[DayOfWeek.SUNDAY.getValue() - 1] > 0) {
            double saturdayWeight = weights[DayOfWeek.SATURDAY.getValue() - 1];
            weights[DayOfWeek.SATURDAY.getValue() - 1] = weights[DayOfWeek.SUNDAY.getValue() - 1];
            weights[DayOfWeek.SUNDAY.getValue() - 1] = saturdayWeight;
        }
        return weights;
    }

    private TrainingExecutionAssessmentDto assessExecution(TrainingPlan plan, Activity activity, CalendarActivitySummaryDto summary, Double tssCompliance) {
        var execution = plan != null ? executionRepository.findLatestByScheduledWorkoutId(plan.getId()).orElse(null) : null;
        return new TrainingExecutionAssessmentService().assess(plan, activity, summary, tssCompliance, execution);
    }
}
