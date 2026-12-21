package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.PmcDataDto;
import pl.strava.analizator.application.dto.TrainingPlanDto;

@ExtendWith(MockitoExtension.class)
class LoadScenarioServiceTest {

    @Mock private AnalyticsService analyticsService;
    @Mock private TrainingPlanService trainingPlanService;
    @Mock private pl.strava.analizator.domain.port.DailyMetricRepository dailyMetricRepository;
    private final java.time.Clock clock = java.time.Clock.fixed(java.time.Instant.parse("2026-07-20T06:00:00Z"), java.time.ZoneId.of("Europe/Warsaw"));
    private LoadScenarioService service;

    @BeforeEach
    void setUp() {
        service = new LoadScenarioService(analyticsService, trainingPlanService, dailyMetricRepository, clock);
    }

    @Test
    void returnsUnknownInsteadOfCalculatingFromMissingBaseline() {
        LocalDate from = LocalDate.of(2026, 7, 20);
        PmcDataDto missing = PmcDataDto.builder().date(from.minusDays(1))
                .ctl(null).atl(null).tsb(null).build();
        when(analyticsService.getPmc(from.minusDays(1), from.minusDays(1))).thenReturn(List.of(missing));

        var result = service.calculate(from, from.plusDays(7));

        assertThat(result.getAvailability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN);
        assertThat(result.getPoints()).isEmpty();
    }

    @Test
    void aRangeStartingLaterReplaysThePlansFromTomorrow() {
        LocalDate today = LocalDate.of(2026, 7, 20);
        LocalDate from = today.plusDays(5);
        PmcDataDto baseline = PmcDataDto.builder().date(today)
                .ctl(BigDecimal.valueOf(40)).atl(BigDecimal.valueOf(40)).tsb(BigDecimal.ZERO).build();
        when(analyticsService.getPmc(today, today)).thenReturn(List.of(baseline));
        when(trainingPlanService.getPlans(today.plusDays(1), from.plusDays(1))).thenReturn(List.of(
                TrainingPlanDto.builder().date(today.plusDays(4)).plannedTss(BigDecimal.valueOf(150)).build()));

        var result = service.calculate(from, from.plusDays(1));

        assertThat(result.getAvailability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.AVAILABLE);
        assertThat(result.getPoints()).hasSize(2);
        assertThat(result.getPoints().get(0).getDate()).isEqualTo(from);
        assertThat(result.getPoints().get(0).getForm()).isNegative(); // the 150 TSS on the eve of the range still weighs
    }

    @Test
    void calculatesDeterministicScenarioFromCurrentLoadAndPlannedTss() {
        LocalDate from = LocalDate.of(2026, 7, 20);
        PmcDataDto baseline = PmcDataDto.builder().date(from.minusDays(1))
                .ctl(BigDecimal.valueOf(40)).atl(BigDecimal.valueOf(50)).tsb(BigDecimal.valueOf(-10)).build();
        TrainingPlanDto plan = TrainingPlanDto.builder().date(from)
                .plannedTss(BigDecimal.valueOf(80)).build();
        when(analyticsService.getPmc(from.minusDays(1), from.minusDays(1))).thenReturn(List.of(baseline));
        when(trainingPlanService.getPlans(from, from.plusDays(1))).thenReturn(List.of(plan));

        var result = service.calculate(from, from.plusDays(1));

        assertThat(result.getAvailability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.AVAILABLE);
        assertThat(result.getPoints()).hasSize(2);
        assertThat(result.getPoints().get(0).getPlannedTss()).isEqualByComparingTo("80");
        assertThat(result.getAssumptions()).anyMatch(value -> value.contains("nie prognoza"));
        assertThat(result.getPoints().get(0).getForm()).isEqualByComparingTo("-10.0"); // start of the race day, not after it
    }

    @Test
    void skippedPlansAddNoLoadAndTodaysRideReplacesItsPlan() {
        LocalDate today = LocalDate.of(2026, 7, 20);
        PmcDataDto baseline = PmcDataDto.builder().date(today.minusDays(1))
                .ctl(BigDecimal.valueOf(40)).atl(BigDecimal.valueOf(50)).tsb(BigDecimal.valueOf(-10)).build();
        when(analyticsService.getPmc(today.minusDays(1), today.minusDays(1))).thenReturn(List.of(baseline));
        when(trainingPlanService.getPlans(today, today.plusDays(1))).thenReturn(List.of(
                TrainingPlanDto.builder().date(today).status("COMPLETED").plannedTss(BigDecimal.valueOf(60)).build(),
                TrainingPlanDto.builder().date(today.plusDays(1)).status("SKIPPED").plannedTss(BigDecimal.valueOf(90)).build()));
        when(dailyMetricRepository.findNumericSeries(org.mockito.ArgumentMatchers.eq("daily_tss"), org.mockito.ArgumentMatchers.any()))
                .thenReturn(java.util.Map.of(today, BigDecimal.valueOf(120)));

        var result = service.calculate(today, today.plusDays(1));

        assertThat(result.getPoints().get(0).getPlannedTss()).isEqualByComparingTo("120");
        assertThat(result.getPoints().get(1).getPlannedTss()).isEqualByComparingTo("0");
    }
}
