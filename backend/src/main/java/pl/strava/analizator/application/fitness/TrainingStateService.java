package pl.strava.analizator.application.fitness;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.TrainingStateDto;
import pl.strava.analizator.feedback.domain.ActivityFeedback;
import pl.strava.analizator.feedback.domain.ExpectedRpeModel;
import pl.strava.analizator.feedback.domain.RpeSample;
import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.feedback.domain.port.ActivityFeedbackRepository;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.port.TrainingStateRepository;
import pl.strava.analizator.domain.state.DailyTrainingState;
import pl.strava.analizator.domain.state.SessionSignals;
import pl.strava.analizator.domain.state.TrainingStateAssessor;
import pl.strava.analizator.domain.vo.DateRange;

/**
 * Collects the per-session signals (cardiac cost from the HR model, RPE vs expected, day-form
 * deviation, morning check-in) and stores the assessed training status per day.
 */
@Service
@RequiredArgsConstructor
public class TrainingStateService {

    private static final OffsetDateTime EARLIEST = OffsetDateTime.of(2000, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);
    private static final int PAGE_SIZE = 100;

    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository metricRepository;
    private final ActivityFeedbackRepository feedbackRepository;
    private final HrModelRepository hrModelRepository;
    private final FormScoreRepository formScoreRepository;
    private final DailySummaryRepository dailySummaryRepository;
    private final AthleteProfileRepository profileRepository;
    private final TrainingStateRepository repository;
    private final Clock clock;

    /**
     * Nightly, with or without the ML sidecar: the state was refreshed only inside the ML job, so on a server without
     * ML new RPE ratings, check-ins and assessor versions never reached it.
     */
    @Scheduled(cron = "0 10 0 * * *", zone = "${app.timezone}")
    public void nightlyRefresh() {
        try {
            refresh();
        } catch (RuntimeException exception) {
            org.slf4j.LoggerFactory.getLogger(TrainingStateService.class)
                    .warn("Nightly training state refresh failed: {}", exception.getMessage());
        }
    }

    public List<DailyTrainingState> refresh() {
        Map<UUID, ActivityCoreView> activities = activities();
        Map<UUID, Double> cardiac = hrModelRepository.findRideCosts();
        Map<UUID, Double> rpeResiduals = new ExpectedRpeModel().residuals(rpeSamples(activities));
        LocalDate today = LocalDate.now(clock);
        Map<UUID, Double> form = new HashMap<>();
        for (ActivityFormScore score : formScoreRepository.findActivityScores(LocalDate.of(2000, 1, 1), today.plusDays(1))) {
            if (score.deviation() != null) {
                form.put(score.activityId(), score.deviation());
            }
        }
        Map<LocalDate, Double> wellness = wellness(today);
        Map<LocalDate, Double> restingHr = restingHeartRate(today);

        List<SessionSignals> sessions = new ArrayList<>();
        for (ActivityCoreView activity : activities.values()) {
            UUID id = activity.getId();
            if (!cardiac.containsKey(id) && !rpeResiduals.containsKey(id) && !form.containsKey(id)) {
                continue;
            }
            LocalDate date = localDate(activity);
            sessions.add(new SessionSignals(id, date, cardiac.get(id), rpeResiduals.get(id), form.get(id), wellness.get(date),
                    restingHr.get(date)));
        }
        List<DailyTrainingState> states = new TrainingStateAssessor().assess(sessions);
        repository.replaceAll(states, TrainingStateAssessor.VERSION);
        return states;
    }

    public Optional<TrainingStateDto> latest() {
        return repository.findLatest().map(TrainingStateService::toDto);
    }

    static TrainingStateDto toDto(DailyTrainingState state) {
        return TrainingStateDto.builder()
                .date(state.date())
                .state(state.state().name())
                .rawState(state.rawState().name())
                .cardiacCostBpm(round(state.cardiacCostEwma(), 1))
                .rpeResidual(round(state.rpeResidualEwma(), 2))
                .formPct(state.formEwma() != null ? round((Math.exp(state.formEwma()) - 1) * 100, 1) : null)
                .wellness(round(state.wellnessEwma(), 2))
                .reasons(state.reasons())
                .build();
    }

    private static Double round(Double value, int digits) {
        if (value == null || !Double.isFinite(value)) {
            return null;
        }
        double scale = Math.pow(10, digits);
        return Math.round(value * scale) / scale;
    }

    private List<RpeSample> rpeSamples(Map<UUID, ActivityCoreView> activities) {
        List<ActivityFeedback> feedback = feedbackRepository.findAll();
        if (feedback.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = feedback.stream().map(ActivityFeedback::activityId).toList();
        Map<UUID, BigDecimal> intensityFactors = metricRepository.findNumericValues(ids, "intensity_factor");
        Double hrMax = hrModelRepository.findHrMax().orElseGet(() -> profileRepository.findFirst()
                .map(profile -> profile.getMaxHrBpm() != null ? profile.getMaxHrBpm().doubleValue() : null).orElse(null));
        List<RpeSample> samples = new ArrayList<>();
        for (ActivityFeedback rating : feedback) {
            ActivityCoreView activity = activities.get(rating.activityId());
            if (activity == null || activity.getMovingTimeSec() == null) {
                continue;
            }
            Double intensityFactor = null;
            Double hrShare = null;
            if (Boolean.TRUE.equals(activity.getDeviceWatts()) && intensityFactors.get(rating.activityId()) != null) {
                intensityFactor = intensityFactors.get(rating.activityId()).doubleValue();
            } else if (activity.getAvgHeartrate() != null && hrMax != null && hrMax > 0) {
                hrShare = activity.getAvgHeartrate() / hrMax;
            }
            samples.add(new RpeSample(rating.activityId(), localDate(activity), activity.getSportType(),
                    activity.getMovingTimeSec() / 60.0, intensityFactor, hrShare, rating.rpe()));
        }
        return samples;
    }

    /** Morning check-in as -2..+2 (mean of sleep, legs, motivation and inverted soreness, centred on 3). */
    private Map<LocalDate, Double> wellness(LocalDate today) {
        Map<LocalDate, Double> result = new HashMap<>();
        for (DailySummary day : dailySummaryRepository.findByDateRange(DateRange.of(LocalDate.of(2000, 1, 1), today.plusDays(1)))) {
            if (day.getCheckInSleepQuality() != null && day.getCheckInLegFreshness() != null
                    && day.getCheckInMotivation() != null && day.getCheckInSoreness() != null) {
                result.put(day.getDate(), ((day.getCheckInSleepQuality() - 3) + (day.getCheckInLegFreshness() - 3)
                        + (day.getCheckInMotivation() - 3) + (3 - day.getCheckInSoreness())) / 4.0);
            }
        }
        return result;
    }

    /** Morning resting heart rate per day (entered on the Health page or imported). */
    private Map<LocalDate, Double> restingHeartRate(LocalDate today) {
        Map<LocalDate, Double> result = new HashMap<>();
        for (DailySummary day : dailySummaryRepository.findByDateRange(DateRange.of(LocalDate.of(2000, 1, 1), today.plusDays(1)))) {
            if (day.getRestingHrBpm() != null && day.getRestingHrBpm() > 0) {
                result.put(day.getDate(), day.getRestingHrBpm().doubleValue());
            }
        }
        return result;
    }

    private Map<UUID, ActivityCoreView> activities() {
        Map<UUID, ActivityCoreView> all = new HashMap<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(null, null, EARLIEST, to, page++, PAGE_SIZE);
            result.items().stream().filter(item -> item.getStartedAt() != null).forEach(item -> all.put(item.getId(), item));
        } while (page < result.totalPages());
        return all;
    }

    private LocalDate localDate(ActivityCoreView activity) {
        return activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
    }
}
