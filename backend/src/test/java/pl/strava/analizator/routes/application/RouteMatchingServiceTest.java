package pl.strava.analizator.routes.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.routes.application.dto.MatchedRidePointDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.routes.domain.MatchedRoute;
import pl.strava.analizator.routes.domain.RouteFingerprint;
import pl.strava.analizator.routes.domain.RouteGroup;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.routes.domain.port.RouteMatchRepository;

@ExtendWith(MockitoExtension.class)
class RouteMatchingServiceTest {
    @Mock RouteMatchRepository repository;
    @Mock ActivityReadRepository activities;
    @Mock ActivityMetricRepository metrics;

    @Test
    void aRunOnTheUsualLoopIsNeverMatchedToARoute() {
        RouteMatchingService service = new RouteMatchingService(repository, activities, metrics, new RouteMatchingAlgorithm());

        assertThat(service.matchActivity(Activity.builder().id(java.util.UUID.randomUUID()).sportType("running")
                .summaryPolyline("_p~iF~ps|U_ulLnnqC").build())).isEmpty();
        org.mockito.Mockito.verify(repository, org.mockito.Mockito.never()).findExactCandidates(any(), any(), anyInt(), any());
    }

    @Test
    void aTrainerRideIsNeverMatchedToARoute() {
        RouteMatchingService service = new RouteMatchingService(repository, activities, metrics, new RouteMatchingAlgorithm());

        assertThat(service.matchActivity(Activity.builder().id(java.util.UUID.randomUUID()).sportType("cycling").trainer(true)
                .summaryPolyline("_p~iF~ps|U_ulLnnqC").build())).isEmpty();
        // stored as UNAVAILABLE so the route backfill does not pick it again and again
        org.mockito.Mockito.verify(repository).saveFingerprint(org.mockito.ArgumentMatchers.argThat(f -> "UNAVAILABLE".equals(f.getCapability())));
        org.mockito.Mockito.verify(repository, org.mockito.Mockito.never()).findExactCandidates(any(), any(), anyInt(), any());
    }

    @Test
    void persistsUnavailableFingerprintOnlyOnceForAnEmptyGpsRoute() {
        UUID activityId = UUID.randomUUID();
        AtomicReference<RouteFingerprint> persisted = new AtomicReference<>();
        when(repository.findMatchByActivity(activityId, RouteMatchingAlgorithm.VERSION)).thenReturn(Optional.empty());
        when(repository.findFingerprint(activityId, RouteMatchingAlgorithm.VERSION))
                .thenAnswer(ignored -> Optional.ofNullable(persisted.get()));
        when(repository.saveFingerprint(any())).thenAnswer(invocation -> {
            RouteFingerprint value = invocation.getArgument(0);
            persisted.set(value);
            return value;
        });
        RouteMatchingService service = new RouteMatchingService(repository, activities, metrics, new RouteMatchingAlgorithm());

        assertThat(service.matchActivity(Activity.builder().id(activityId).sportType("cycling").summaryPolyline("").build())).isEmpty();
        assertThat(service.matchActivity(Activity.builder().id(activityId).sportType("cycling").summaryPolyline("").build())).isEmpty();

        ArgumentCaptor<RouteFingerprint> saved = ArgumentCaptor.forClass(RouteFingerprint.class);
        verify(repository, org.mockito.Mockito.times(1)).saveFingerprint(saved.capture());
        assertThat(saved.getValue().getCapability()).isEqualTo("UNAVAILABLE");
        assertThat(saved.getValue().getDistanceM()).isNull();
    }

    @Test
    void ridePointsCarryMeasuredNormalizedPowerAndIntensityOnly() {
        UUID groupId = UUID.randomUUID();
        UUID older = UUID.randomUUID();
        UUID current = UUID.randomUUID();
        UUID estimated = UUID.randomUUID();
        MatchedRoute currentMatch = match(groupId, current);
        when(repository.findMatchByActivity(current, RouteMatchingAlgorithm.VERSION)).thenReturn(Optional.of(currentMatch));
        when(repository.findGroup(groupId)).thenReturn(Optional.of(RouteGroup.builder().id(groupId).familyId(UUID.randomUUID()).build()));
        when(repository.findMatchesByGroup(groupId)).thenReturn(List.of(match(groupId, older), currentMatch, match(groupId, estimated)));
        when(activities.findCoresByIds(any())).thenReturn(List.of(
                ActivityCoreView.builder().id(older).sportType("cycling").deviceWatts(true).startedAt(OffsetDateTime.parse("2026-08-24T08:30:00Z")).build(),
                ActivityCoreView.builder().id(current).sportType("cycling").deviceWatts(true).startedAt(OffsetDateTime.parse("2026-09-06T08:49:00Z")).build(),
                ActivityCoreView.builder().id(estimated).sportType("cycling").deviceWatts(false).avgPowerW((short) 180).startedAt(OffsetDateTime.parse("2026-09-10T08:00:00Z")).build()));
        when(metrics.findNumericValues(any(), org.mockito.ArgumentMatchers.eq("normalized_power")))
                .thenReturn(Map.of(current, new BigDecimal("167.4"), older, new BigDecimal("162"), estimated, new BigDecimal("190")));
        when(metrics.findNumericValues(any(), org.mockito.ArgumentMatchers.eq("intensity_factor")))
                .thenReturn(Map.of(current, new BigDecimal("0.72")));
        RouteMatchingService service = new RouteMatchingService(repository, activities, metrics, new RouteMatchingAlgorithm());

        List<MatchedRidePointDto> trend = service.findForActivity(current).orElseThrow().getTrend();

        assertThat(trend).extracting(MatchedRidePointDto::getNormalizedPowerW).containsExactly(162.0, 167.4, null);
        assertThat(trend).extracting(MatchedRidePointDto::getIntensityFactor).containsExactly(null, 0.72, null);
        // Strava's estimate for a ride without a meter is no measurement
        assertThat(trend.get(2).getAveragePowerW()).isNull();
    }

    private static MatchedRoute match(UUID groupId, UUID activityId) {
        return MatchedRoute.builder().routeGroupId(groupId).activityId(activityId).similarityPercent(new BigDecimal("97.00"))
                .directionVariant("SAME").build();
    }
}
