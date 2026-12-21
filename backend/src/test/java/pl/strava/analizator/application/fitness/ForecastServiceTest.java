package pl.strava.analizator.application.fitness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.ForecastPort;
import pl.strava.analizator.domain.port.HrModelRepository;

class ForecastServiceTest {

    @Test
    void aRideDayWithoutTssIsUnknownNotZeroAndRestDaysStayAbsent() {
        DailyMetricRepository metrics = mock(DailyMetricRepository.class);
        HrModelRepository hrModels = mock(HrModelRepository.class);
        ActivityReadRepository activities = mock(ActivityReadRepository.class);
        ForecastPort port = mock(ForecastPort.class);
        when(metrics.findNumericSeries(any(), any())).thenReturn(Map.of());
        when(metrics.findNumericSeries(org.mockito.ArgumentMatchers.eq("daily_tss"), any()))
                .thenReturn(Map.of(LocalDate.of(2026, 5, 1), BigDecimal.valueOf(55)));
        when(hrModels.findRideCosts()).thenReturn(Map.of());
        when(activities.findAllCores()).thenReturn(List.of(
                core("2026-05-01T08:00:00Z"), core("2026-05-03T08:00:00Z"),
                // a gym session without TSS is not an unknown day (DECISIONS: only rides break the chain)
                core("2026-05-04T18:00:00Z").toBuilder().sportType("strength").build()));
        Clock clock = Clock.fixed(Instant.parse("2026-06-01T00:00:00Z"), ZoneOffset.UTC);

        new ForecastService(metrics, hrModels, activities, port, clock).forecast();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<LocalDate, Double>> tss = ArgumentCaptor.forClass(Map.class);
        verify(port).forecast(tss.capture(), any(), any());
        assertThat(tss.getValue()).containsEntry(LocalDate.of(2026, 5, 1), 55.0)
                .containsKey(LocalDate.of(2026, 5, 3))
                .doesNotContainKey(LocalDate.of(2026, 5, 2))
                .doesNotContainKey(LocalDate.of(2026, 5, 4));
        assertThat(tss.getValue().get(LocalDate.of(2026, 5, 3))).isNull();
    }

    private static ActivityCoreView core(String startedAt) {
        return ActivityCoreView.builder().startedAt(OffsetDateTime.parse(startedAt)).build();
    }
}
