package pl.strava.analizator.health.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.vo.DateRange;

@ExtendWith(MockitoExtension.class)
class HealthServiceTest {

    @Mock
    private DailySummaryRepository dailySummaryRepository;

    private HealthService healthService;

    @BeforeEach
    void setUp() {
        healthService = new HealthService(java.time.Clock.systemDefaultZone(), dailySummaryRepository);
    }

    // --- getOverview tests ---

    @Test
    void getOverviewWithNoData_returnsNullLatestAndEmptyTrends() {
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of());

        HealthService.HealthOverview overview = healthService.getOverview(
                LocalDate.of(2024, 1, 1), LocalDate.of(2024, 1, 30));

        assertThat(overview.latest()).isNull();
        assertThat(overview.hrvTrend().direction()).isEqualTo("brak danych");
        assertThat(overview.hrvTrend().directionCode()).isNull();
        assertThat(overview.hrvTrend().current()).isNull();
        assertThat(overview.sleepTrend().latestScore()).isNull();
        assertThat(overview.stressTrend().current()).isNull();
        assertThat(overview.restingHrTrend().current()).isNull();
    }

    @Test
    void getOverviewWithData_calculatesHrvAndSleepTrends() {
        List<DailySummary> data = build7DaysOfHealthData();
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(data);

        HealthService.HealthOverview overview = healthService.getOverview(
                LocalDate.of(2024, 6, 1), LocalDate.of(2024, 6, 7));

        assertThat(overview.latest()).isNotNull();
        assertThat(overview.latest().getDate()).isEqualTo(LocalDate.of(2024, 6, 7));

        assertThat(overview.hrvTrend().current()).isNotNull();
        assertThat(overview.hrvTrend().periodAvg()).isNotNull();
        assertThat(overview.hrvTrend().sevenDayAvg()).isNotNull();
        assertThat(overview.hrvTrend().direction()).isIn("rosnący", "malejący", "stabilny");
        assertThat(overview.hrvTrend().directionCode()).isIn("RISING", "FALLING", "FLAT");

        assertThat(overview.sleepTrend().latestScore()).isEqualTo((short) 84);
        assertThat(overview.sleepTrend().avgScore()).isNotNull();
        assertThat(overview.sleepTrend().avgDurationSeconds()).isNotNull();

        assertThat(overview.stressTrend().current()).isNotNull();
        assertThat(overview.stressTrend().avg()).isNotNull();

        assertThat(overview.restingHrTrend().current()).isNotNull();
        assertThat(overview.restingHrTrend().avg()).isNotNull();
    }

    // --- getRecoveryStatus tests ---

    @Test
    void getRecoveryStatusWithNoData_returnsUnknownInsteadOfZeroScore() {
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of());

        HealthService.RecoveryStatus status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 7));

        assertThat(status.score()).isNull();
        assertThat(status.availability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN);
        assertThat(status.level()).isEqualTo("brak danych");
        assertThat(status.description()).contains("Brak danych");
        assertThat(status.alerts()).isEmpty();
    }

    @Test
    void anElevatedMorningRestingHrLowersTheScore() {
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of(
                rhr(3, 48), rhr(4, 49), rhr(5, 47), rhr(6, 58)));

        var status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 6));

        assertThat(status.availability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.AVAILABLE);
        assertThat(status.score()).isEqualTo(35); // +10 bpm over the three days before
    }

    @Test
    void aMeasureWithoutABaselineIsNoFlatFifty() {
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of(rhr(6, 58)));

        var status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 6));

        assertThat(status.score()).isNull();
        assertThat(status.availability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.PARTIAL);
    }

    private static DailySummary rhr(int day, int bpm) {
        return DailySummary.builder().date(LocalDate.of(2024, 6, day)).restingHrBpm((short) bpm).build();
    }

    @Test
    void daysOldDeviceDataIsOnlyPartialForToday() {
        // Mon–Wed from the watch, asked on Sunday: not this morning's recovery
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of(
                DailySummary.builder().date(LocalDate.of(2024, 6, 3)).sleepScore((short) 40).bodyBattery((short) 20).build(),
                DailySummary.builder().date(LocalDate.of(2024, 6, 4)).sleepScore((short) 40).bodyBattery((short) 20).build(),
                DailySummary.builder().date(LocalDate.of(2024, 6, 5)).sleepScore((short) 40).bodyBattery((short) 20).build()));

        assertThat(healthService.getRecoveryStatus(LocalDate.of(2024, 6, 9)).availability())
                .isEqualTo(pl.strava.analizator.domain.model.DataAvailability.PARTIAL);
        assertThat(healthService.getRecoveryStatus(LocalDate.of(2024, 6, 6)).availability())
                .isEqualTo(pl.strava.analizator.domain.model.DataAvailability.AVAILABLE);
    }

    @Test
    void getRecoveryStatusIgnoresDaysWithOnlyAMorningCheckIn() {
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(List.of(
                DailySummary.builder().date(LocalDate.of(2024, 6, 5)).checkInSleepQuality((short) 2).build(),
                DailySummary.builder().date(LocalDate.of(2024, 6, 6)).checkInSleepQuality((short) 2).build(),
                DailySummary.builder().date(LocalDate.of(2024, 6, 7)).checkInSleepQuality((short) 1).build()));

        HealthService.RecoveryStatus status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 7));

        assertThat(status.score()).isNull();
        assertThat(status.availability()).isEqualTo(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN);
    }

    @Test
    void getRecoveryStatusHighRecovery_goodMetricsYieldHighScore() {
        List<DailySummary> data = buildHighRecoveryData();
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(data);

        HealthService.RecoveryStatus status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 7));

        assertThat(status.score()).isGreaterThanOrEqualTo(70);
        assertThat(status.level()).isIn("pełna regeneracja", "dobra regeneracja");
    }

    @Test
    void getRecoveryStatusLowRecovery_poorMetricsYieldLowScore() {
        List<DailySummary> data = buildLowRecoveryData();
        when(dailySummaryRepository.findByDateRange(any(DateRange.class))).thenReturn(data);

        HealthService.RecoveryStatus status = healthService.getRecoveryStatus(LocalDate.of(2024, 6, 7));

        assertThat(status.score()).isLessThanOrEqualTo(40);
        assertThat(status.level()).isIn("umiarkowane zmęczenie", "duże zmęczenie", "wyczerpanie");
    }

    // --- detectAlerts tests ---

    @Test
    void detectAlertsTriggersOnDecliningHrv() {
        List<DailySummary> data = buildDecliningHrvData();
        DailySummary latest = data.getLast();

        List<String> alerts = healthService.detectAlerts(data, latest);

        assertThat(alerts).anyMatch(a -> a.contains("HRV poniżej 80%"));
    }

    @Test
    void detectAlertsTriggersOnHighStress() {
        DailySummary latest = dailySummary(LocalDate.of(2024, 6, 7))
                .stressAvg((short) 75)
                .build();

        List<String> alerts = healthService.detectAlerts(List.of(latest), latest);

        assertThat(alerts).anyMatch(a -> a.contains("Wysoki poziom stresu"));
    }

    @Test
    void detectAlertsTriggersOnPoorSleep() {
        DailySummary latest = dailySummary(LocalDate.of(2024, 6, 7))
                .sleepScore((short) 30)
                .build();

        List<String> alerts = healthService.detectAlerts(List.of(latest), latest);

        assertThat(alerts).anyMatch(a -> a.contains("Niska jakość snu"));
    }

    @Test
    void detectAlertsTriggersOnLowBodyBattery() {
        DailySummary latest = dailySummary(LocalDate.of(2024, 6, 7))
                .bodyBattery((short) 15)
                .build();

        List<String> alerts = healthService.detectAlerts(List.of(latest), latest);

        assertThat(alerts).anyMatch(a -> a.contains("Niski Body Battery"));
    }

    // --- getHealthTimeline tests ---

    @Test
    void getHealthTimelineReturnsDaysInRange() {
        DailySummary day1 = DailySummary.builder()
                .id(UUID.randomUUID())
                .date(LocalDate.of(2024, 6, 1))
                .restingHrBpm((short) 55)
                .build();
        DailySummary day2 = DailySummary.builder()
                .id(UUID.randomUUID())
                .date(LocalDate.of(2024, 6, 3))
                .restingHrBpm((short) 58)
                .build();
        when(dailySummaryRepository.findByDateRange(any(DateRange.class)))
                .thenReturn(List.of(day1, day2));

        List<HealthService.HealthDay> timeline = healthService.getHealthTimeline(
                LocalDate.of(2024, 6, 1), LocalDate.of(2024, 6, 3));

        assertThat(timeline).hasSize(2);
        assertThat(timeline.get(0).date()).isEqualTo(LocalDate.of(2024, 6, 1));
        assertThat(timeline.get(1).date()).isEqualTo(LocalDate.of(2024, 6, 3));
    }

    @Test
    void getHealthTimelineReturnsSortedByDate() {
        DailySummary day3 = dailySummary(LocalDate.of(2024, 6, 3)).build();
        DailySummary day1 = dailySummary(LocalDate.of(2024, 6, 1)).build();
        DailySummary day2 = dailySummary(LocalDate.of(2024, 6, 2)).build();

        when(dailySummaryRepository.findByDateRange(any(DateRange.class)))
                .thenReturn(List.of(day3, day1, day2));

        List<HealthService.HealthDay> timeline = healthService.getHealthTimeline(
                LocalDate.of(2024, 6, 1), LocalDate.of(2024, 6, 3));

        assertThat(timeline).hasSize(3);
        assertThat(timeline.get(0).date()).isEqualTo(LocalDate.of(2024, 6, 1));
        assertThat(timeline.get(1).date()).isEqualTo(LocalDate.of(2024, 6, 2));
        assertThat(timeline.get(2).date()).isEqualTo(LocalDate.of(2024, 6, 3));
    }

    // --- Test data builders ---

    private DailySummary.DailySummaryBuilder dailySummary(LocalDate date) {
        return DailySummary.builder().date(date);
    }

    private List<DailySummary> build7DaysOfHealthData() {
        List<DailySummary> data = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            data.add(DailySummary.builder()
                    .date(LocalDate.of(2024, 6, i))
                    .restingHrBpm((short) (50 + i))
                    .hrvRmssd(BigDecimal.valueOf(40 + i * 2))
                    .sleepScore((short) (70 + i * 2))
                    .sleepDurationSeconds(25200 + i * 600)
                    .deepSleepSeconds(5400 + i * 100)
                    .lightSleepSeconds(10800 + i * 100)
                    .remSleepSeconds(5400 + i * 50)
                    .awakeSleepSeconds(1800 + i * 50)
                    .bodyBattery((short) (60 + i * 3))
                    .stressAvg((short) (30 + i))
                    .steps(8000 + i * 500)
                    .activeCalories(400 + i * 50)
                    .build());
        }
        return data;
    }

    private List<DailySummary> buildHighRecoveryData() {
        List<DailySummary> data = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            data.add(DailySummary.builder()
                    .date(LocalDate.of(2024, 6, i))
                    .hrvRmssd(BigDecimal.valueOf(55 + i))
                    .sleepScore((short) 85)
                    .stressAvg((short) 20)
                    .bodyBattery((short) 80)
                    .build());
        }
        return data;
    }

    private List<DailySummary> buildLowRecoveryData() {
        List<DailySummary> data = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            data.add(DailySummary.builder()
                    .date(LocalDate.of(2024, 6, i))
                    .hrvRmssd(BigDecimal.valueOf(50 - i * 5))
                    .sleepScore((short) 35)
                    .stressAvg((short) 80)
                    .bodyBattery((short) 15)
                    .build());
        }
        return data;
    }

    private List<DailySummary> buildDecliningHrvData() {
        List<DailySummary> data = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            data.add(DailySummary.builder()
                    .date(LocalDate.of(2024, 6, i))
                    .hrvRmssd(BigDecimal.valueOf(60))
                    .build());
        }
        // Latest day has HRV well below 80% of average (60 * 0.8 = 48)
        data.add(DailySummary.builder()
                .date(LocalDate.of(2024, 6, 6))
                .hrvRmssd(BigDecimal.valueOf(30))
                .build());
        return data;
    }
}
