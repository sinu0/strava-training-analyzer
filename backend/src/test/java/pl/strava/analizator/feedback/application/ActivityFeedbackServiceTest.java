package pl.strava.analizator.feedback.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.feedback.application.dto.ActivityFeedbackDto;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackRequest;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackListDto;
import pl.strava.analizator.feedback.domain.ActivityFeedback;
import pl.strava.analizator.feedback.domain.PendingFeedback;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.feedback.domain.port.ActivityFeedbackRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;

@ExtendWith(MockitoExtension.class)
class ActivityFeedbackServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 9, 26);

    @Mock private ActivityFeedbackRepository repository;
    @Mock private ActivityReadRepository readRepository;
    @Mock private DailyMetricRepository dailyMetricRepository;

    private ActivityFeedbackService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        service = new ActivityFeedbackService(repository, readRepository, dailyMetricRepository, clock);
    }

    @Test
    void firstUseStartsRequiringRpeFromToday() {
        when(repository.findRequiredFrom()).thenReturn(Optional.empty());

        assertThat(service.requiredFrom()).isEqualTo(TODAY);
        verify(repository).saveRequiredFrom(TODAY);
    }

    @Test
    void pendingSkipsAndStoresRatingsFromTheWorkoutPlayer() {
        UUID fromPlayer = UUID.randomUUID();
        UUID needsRating = UUID.randomUUID();
        OffsetDateTime start = OffsetDateTime.parse("2026-09-26T06:00:00Z");
        when(repository.findRequiredFrom()).thenReturn(Optional.of(TODAY));
        when(repository.findPending(any(), eq(ActivityFeedbackService.PENDING_LIMIT))).thenReturn(List.of(
                new PendingFeedback(fromPlayer, "Trainer", "cycling", start, 3600, null, 6),
                new PendingFeedback(needsRating, "Gym", "strength", start.plusHours(3), 2700, null, null)));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(repository.findSessionLoads(any(), any())).thenReturn(Map.of(fromPlayer, 360.0));

        PendingFeedbackListDto pending = service.pending();

        assertThat(pending.getItems()).singleElement().satisfies(item -> assertThat(item.getActivityId()).isEqualTo(needsRating));
        ArgumentCaptor<ActivityFeedback> saved = ArgumentCaptor.forClass(ActivityFeedback.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().rpe()).isEqualTo(6);
        assertThat(saved.getValue().source()).isEqualTo("WORKOUT_PLAYER");
    }

    @Test
    void savingRefreshesTheDaysSessionLoad() {
        UUID activity = UUID.randomUUID();
        when(readRepository.findCoreById(activity)).thenReturn(Optional.of(ActivityCoreView.builder().id(activity)
                .startedAt(OffsetDateTime.parse("2026-09-25T16:00:00Z")).movingTimeSec(3600)
                .distanceM(new BigDecimal("30000")).build()));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(repository.findSessionLoads(any(), any())).thenReturn(Map.of(activity, 420.0, UUID.randomUUID(), 150.0));

        ActivityFeedbackDto dto = service.save(activity, ActivityFeedbackRequest.builder().rpe(7).legs(3).note("  heavy legs ").build());

        assertThat(dto.getRpe()).isEqualTo(7);
        assertThat(dto.getNote()).isEqualTo("heavy legs");
        assertThat(dto.getSessionLoad()).isEqualTo(420.0);
        ArgumentCaptor<MetricResult> metric = ArgumentCaptor.forClass(MetricResult.class);
        verify(dailyMetricRepository).save(eq(LocalDate.of(2026, 9, 25)), metric.capture());
        assertThat(metric.getValue().getMetricName()).isEqualTo(ActivityFeedbackService.DAILY_LOAD_METRIC);
        assertThat(metric.getValue().getNumericValue().doubleValue()).isEqualTo(570.0);
    }

    @Test
    void rejectsMissingOrOutOfRangeRatings() {
        UUID activity = UUID.randomUUID();
        assertThatThrownBy(() -> service.save(activity, new ActivityFeedbackRequest()))
                .isInstanceOf(IllegalArgumentException.class);
        when(readRepository.findCoreById(activity)).thenReturn(Optional.of(ActivityCoreView.builder().id(activity).build()));
        assertThatThrownBy(() -> service.save(activity, ActivityFeedbackRequest.builder().rpe(11).build()))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.save(activity, ActivityFeedbackRequest.builder().rpe(5).legs(0).build()))
                .isInstanceOf(IllegalArgumentException.class);
        verify(repository, never()).save(any());
    }
}
