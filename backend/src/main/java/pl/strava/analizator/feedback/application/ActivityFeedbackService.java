package pl.strava.analizator.feedback.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ActivityNotFoundException;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackDto;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackRequest;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackDto;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackListDto;
import pl.strava.analizator.feedback.domain.ActivityFeedback;
import pl.strava.analizator.feedback.domain.PendingFeedback;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.feedback.domain.port.ActivityFeedbackRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;

/**
 * Session RPE after every activity. RPE is required for activities started on or after the date the
 * feature was first used; ratings from the in-app workout player are taken over automatically.
 * Every save refreshes the day's session-RPE load ({@code srpe_load}, Foster 2001).
 */
@Service
@RequiredArgsConstructor
public class ActivityFeedbackService {

    public static final String DAILY_LOAD_METRIC = "srpe_load";
    static final int PENDING_LIMIT = 20;

    private final ActivityFeedbackRepository repository;
    private final ActivityReadRepository activityReadRepository;
    private final DailyMetricRepository dailyMetricRepository;
    private final Clock clock;

    public LocalDate requiredFrom() {
        return repository.findRequiredFrom().orElseGet(() -> {
            LocalDate today = LocalDate.now(clock);
            repository.saveRequiredFrom(today);
            return today;
        });
    }

    public PendingFeedbackListDto pending() {
        LocalDate from = requiredFrom();
        List<PendingFeedbackDto> items = new ArrayList<>();
        for (PendingFeedback pending : repository.findPending(from.atStartOfDay(clock.getZone()).toOffsetDateTime(),
                PENDING_LIMIT)) {
            if (pending.workoutRpe() != null) {
                store(pending.activityId(), pending.startedAt(), pending.workoutRpe(), null, null, "WORKOUT_PLAYER");
                continue;
            }
            items.add(PendingFeedbackDto.builder()
                    .activityId(pending.activityId())
                    .name(pending.name())
                    .sportType(pending.sportType())
                    .startedAt(pending.startedAt())
                    .movingTimeSec(pending.movingTimeSec())
                    .distanceM(pending.distanceM())
                    .build());
        }
        return PendingFeedbackListDto.builder().requiredFrom(from).items(items).build();
    }

    public Optional<ActivityFeedbackDto> get(UUID activityId) {
        return repository.find(activityId).map(feedback -> toDto(feedback, activityReadRepository.findCoreById(activityId)
                .map(ActivityCoreView::getMovingTimeSec).orElse(null)));
    }

    public ActivityFeedbackDto save(UUID activityId, ActivityFeedbackRequest request) {
        if (request == null || request.getRpe() == null) {
            throw new IllegalArgumentException("RPE is required");
        }
        ActivityCoreView activity = activityReadRepository.findCoreById(activityId)
                .orElseThrow(() -> new ActivityNotFoundException("Activity not found: " + activityId));
        String note = request.getNote() != null && !request.getNote().isBlank() ? request.getNote().trim() : null;
        ActivityFeedback saved = store(activityId, activity.getStartedAt(), request.getRpe(), request.getLegs(), note, "USER");
        return toDto(saved, activity.getMovingTimeSec());
    }

    private ActivityFeedback store(UUID activityId, OffsetDateTime startedAt, int rpe, Integer legs, String note,
                                   String source) {
        ActivityFeedback saved = repository.save(new ActivityFeedback(activityId, rpe, legs, note, source, null, null));
        if (startedAt != null) {
            refreshDailyLoad(startedAt.atZoneSameInstant(clock.getZone()).toLocalDate());
        }
        return saved;
    }

    private void refreshDailyLoad(LocalDate date) {
        OffsetDateTime from = date.atStartOfDay(clock.getZone()).toOffsetDateTime();
        OffsetDateTime to = date.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
        double load = repository.findSessionLoads(from, to).values().stream().mapToDouble(Double::doubleValue).sum();
        dailyMetricRepository.save(date, MetricResult.numeric(DAILY_LOAD_METRIC, Math.round(load * 10) / 10.0));
    }

    private static ActivityFeedbackDto toDto(ActivityFeedback feedback, Integer movingTimeSec) {
        return ActivityFeedbackDto.builder()
                .activityId(feedback.activityId())
                .rpe(feedback.rpe())
                .legs(feedback.legs())
                .note(feedback.note())
                .source(feedback.source())
                .updatedAt(feedback.updatedAt())
                .sessionLoad(ActivityFeedback.sessionLoad(feedback.rpe(), movingTimeSec))
                .build();
    }
}
