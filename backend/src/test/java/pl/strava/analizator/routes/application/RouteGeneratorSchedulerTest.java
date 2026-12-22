package pl.strava.analizator.routes.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.routes.domain.GeneratedRouteSuggestion;
import pl.strava.analizator.routes.domain.PlannedRoute;
import pl.strava.analizator.routes.domain.RoutePreview;

@ExtendWith(MockitoExtension.class)
class RouteGeneratorSchedulerTest {

    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-22T03:30:00Z"), ZoneOffset.UTC);

    @Mock
    private RouteGeneratorService generatorService;

    @Mock
    private RoutePlannerService plannerService;

    @Test
    void scheduledRunsAndCreatesPlannedRoutes() {
        GeneratedRouteSuggestion suggestion = GeneratedRouteSuggestion.builder()
                .waypoints(List.of(new double[]{50.0, 19.0}, new double[]{50.1, 19.1}))
                .preview(RoutePreview.builder()
                        .polyline(List.of(new double[]{50.0, 19.0}, new double[]{50.1, 19.1}))
                        .distanceM(BigDecimal.valueOf(20000))
                        .elevationGainM(BigDecimal.valueOf(150))
                        .estimatedTimeSec(3600)
                        .estimatedTss(42)
                        .provider("BRouter")
                        .profile("safety#0")
                        .pavedDistanceM(BigDecimal.valueOf(18000))
                        .unpavedDistanceM(BigDecimal.ZERO)
                        .cyclewayDistanceM(BigDecimal.ZERO)
                        .quietDistanceM(BigDecimal.ZERO)
                        .notices(List.of())
                        .build())
                .sourceName("Template")
                .strategy("Strategia testowa")
                .style("balanced")
                .seed(1L)
                .build();

        when(generatorService.generateHistoricalRoute(any())).thenReturn(suggestion);
        when(plannerService.createRoute(any())).thenReturn(PlannedRoute.builder()
                .id(UUID.randomUUID())
                .name("Saved")
                .polyline(List.of())
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build());

        RouteGeneratorScheduler scheduler = new RouteGeneratorScheduler(generatorService, plannerService, CLOCK, 2, 40, 35);
        scheduler.runScheduledGeneration();

        verify(generatorService, times(2)).generateHistoricalRoute(any());
        var saved = org.mockito.ArgumentCaptor.forClass(RoutePlannerService.CreateRouteRequest.class);
        verify(plannerService, times(2)).createRoute(saved.capture());
        assertThat(saved.getAllValues()).extracting(RoutePlannerService.CreateRouteRequest::name)
                .containsExactly("Sugestia trasy: Template, 22.12 (1)", "Sugestia trasy: Template, 22.12 (2)");
    }

    @Test
    void aStraightLineSuggestionIsNotSaved() {
        when(generatorService.generateHistoricalRoute(any())).thenReturn(GeneratedRouteSuggestion.builder()
                .preview(RoutePreview.builder().polyline(List.of(new double[]{50.0, 19.0}, new double[]{50.1, 19.1}))
                        .provider("MANUAL").notices(List.of(RoutePreview.NOTICE_STRAIGHT_LINE)).build())
                .build());

        new RouteGeneratorScheduler(generatorService, plannerService, CLOCK, 2, 40, 35).runScheduledGeneration();

        verify(plannerService, org.mockito.Mockito.never()).createRoute(any());
        // without a routing engine the night stops after the first try (2 were requested)
        verify(generatorService, times(1)).generateHistoricalRoute(any());
    }

    @Test
    void storedSuggestionsStopTheNightlyRunAtTheLimit() {
        when(plannerService.listRoutes()).thenReturn(java.util.stream.IntStream.range(0, RouteGeneratorScheduler.MAX_STORED_SUGGESTIONS)
                .mapToObj(i -> PlannedRoute.builder().name(RouteGeneratorScheduler.SUGGESTION_PREFIX + i).build()).toList());

        new RouteGeneratorScheduler(generatorService, plannerService, CLOCK, 2, 40, 35).runScheduledGeneration();

        verify(generatorService, org.mockito.Mockito.never()).generateHistoricalRoute(any());
    }
}
