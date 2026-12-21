package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.port.ActivityMetricRepository;

class ActivityLoadServiceTest {

    private final ActivityMetricRepository metrics = mock(ActivityMetricRepository.class);
    private final ActivityLoadService service = new ActivityLoadService(metrics);

    @Test
    void measuredPowerWinsOverHeartRateEstimatedPowerFallsBackAndNoMetricIsNoLoad() {
        Activity measured = Activity.builder().id(UUID.randomUUID()).deviceWatts(true).build();
        Activity estimated = Activity.builder().id(UUID.randomUUID()).deviceWatts(false).build();
        Activity bare = Activity.builder().id(UUID.randomUUID()).deviceWatts(true).build();
        when(metrics.findNumericValues(anyList(), eq("training_stress_score"))).thenReturn(Map.of(
                measured.getId(), BigDecimal.valueOf(90), estimated.getId(), BigDecimal.valueOf(70)));
        when(metrics.findNumericValues(anyList(), eq("hr_training_stress_score"))).thenReturn(Map.of(
                measured.getId(), BigDecimal.valueOf(80), estimated.getId(), BigDecimal.valueOf(60)));

        Map<UUID, BigDecimal> loads = service.getLoads(List.of(measured, estimated, bare));

        assertThat(loads).containsEntry(measured.getId(), BigDecimal.valueOf(90))
                .containsEntry(estimated.getId(), BigDecimal.valueOf(60)) // estimated power is not trusted
                .doesNotContainKey(bare.getId()); // absent, not an inferred zero
    }
}
