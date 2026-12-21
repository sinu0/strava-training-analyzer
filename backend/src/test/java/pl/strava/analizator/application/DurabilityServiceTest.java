package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.strava.analizator.application.dto.DurabilityInsightDto;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;

@ExtendWith(MockitoExtension.class)
class DurabilityServiceTest {

    @Spy private Clock clock = Clock.systemDefaultZone();
    @Mock private ActivityReadRepository activityReadRepository;
    @Mock private ActivityMetricRepository activityMetricRepository;
    @InjectMocks private DurabilityService service;

    @Test
    void getDurabilityInsights_buildsStableSummaryFromRecentLongRides() {
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling").deviceWatts(true)
                .id(activityId)
                .name("Long endurance")
                .sportType("Ride")
                .startedAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(3))
                .movingTimeSec(2 * 60 * 60)
                .build();
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), MetricNames.TSS))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(120)));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "aerobic_decoupling"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(3.2)));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "power_fade"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(2.4)));

        DurabilityInsightDto durability = service.getDurabilityInsights();

        assertThat(durability.getTrend()).isEqualTo("STABLE");
        assertThat(durability.getLabel()).isEqualTo("Trzymasz końcówkę");
        assertThat(durability.getAvgAerobicDecoupling()).isEqualByComparingTo(BigDecimal.valueOf(3.20));
        assertThat(durability.getAvgPowerFade()).isEqualByComparingTo(BigDecimal.valueOf(2.40));
        assertThat(durability.getAvgDurabilityScore()).isEqualTo(80);
        assertThat(durability.getWorkouts()).singleElement()
                .extracting("durationMin", "durabilityScore")
                .containsExactly(120, 80);
    }

    @Test
    void getDurabilityInsights_withoutDecouplingAndFadeLeavesScoreUnknown() {
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling").deviceWatts(true)
                .id(activityId)
                .name("No power ride")
                .sportType("Ride")
                .startedAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(3))
                .movingTimeSec(2 * 60 * 60)
                .build();
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(any(), anyString()))
                .thenReturn(Map.of());

        DurabilityInsightDto durability = service.getDurabilityInsights();

        assertThat(durability.getTrend()).isEqualTo("NO_DATA");
        assertThat(durability.getAvgAerobicDecoupling()).isNull();
        assertThat(durability.getAvgPowerFade()).isNull();
        assertThat(durability.getAvgDurabilityScore()).isNull();
        assertThat(durability.getWorkouts()).singleElement().extracting("durabilityScore").isNull();
    }
}
