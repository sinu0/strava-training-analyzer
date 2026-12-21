package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TimeZone;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.application.dto.WeeklyMmpDto;
import pl.strava.analizator.domain.vo.BestEfforts;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class AnalyticsServiceWeeklyMmpTest {

    private DailyMetricRepository dailyMetricRepository;
    private ActivityReadRepository activityReadRepository;
    private ActivityMetricRepository activityMetricRepository;
    private AthleteProfileRepository athleteProfileRepository;
    private DailySummaryRepository dailySummaryRepository;
    private AnalyticsService analyticsService;
    private TimeZone originalTimeZone;

    @BeforeEach
    void setUp() {
        originalTimeZone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Warsaw"));

        dailyMetricRepository = mock(DailyMetricRepository.class);
        activityReadRepository = mock(ActivityReadRepository.class);
        activityMetricRepository = mock(ActivityMetricRepository.class);
        athleteProfileRepository = mock(AthleteProfileRepository.class);
        dailySummaryRepository = mock(DailySummaryRepository.class);
        analyticsService = new AnalyticsService(java.time.Clock.systemDefaultZone(),
                dailyMetricRepository, activityReadRepository,
                activityMetricRepository, athleteProfileRepository, dailySummaryRepository);
    }

    @AfterEach
    void tearDown() {
        TimeZone.setDefault(originalTimeZone);
    }

    @Test
    void getWeeklyMmp_emptyDateRange_returnsEmptyList() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of());

        List<WeeklyMmpDto> result = analyticsService.getWeeklyMmp(
                LocalDate.of(2024, 6, 1), LocalDate.of(2024, 6, 30));

        assertThat(result).isEmpty();
    }

    @Test
    void getWeeklyMmp_activitiesGroupedByWeek() {
        // Two activities in the same week (Mon 2024-07-08 to Sun 2024-07-14)
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();
        OffsetDateTime mon = LocalDate.of(2024, 7, 8)
                .atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime().plusHours(10);
        OffsetDateTime wed = LocalDate.of(2024, 7, 10)
                .atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime().plusHours(10);

        ActivityCoreView a1 = ActivityCoreView.builder().id(id1).sportType("cycling").deviceWatts(true).startedAt(mon).build();
        ActivityCoreView a2 = ActivityCoreView.builder().id(id2).sportType("cycling").deviceWatts(true).startedAt(wed).build();

        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(a1, a2));

        // ActivityCoreView 1: 5min best = 300W

        // ActivityCoreView 2: 5min best = 320W (higher)
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(
                id1, BestEfforts.fromJson(Map.of("efforts", Map.of("300", 300.0))),
                id2, BestEfforts.fromJson(Map.of("efforts", Map.of("300", 320.0)))));

        List<WeeklyMmpDto> result = analyticsService.getWeeklyMmp(
                LocalDate.of(2024, 7, 1), LocalDate.of(2024, 7, 14));

        assertThat(result).hasSize(1);
        WeeklyMmpDto week = result.get(0);
        assertThat(week.weekStart()).isEqualTo(LocalDate.of(2024, 7, 8));
        assertThat(week.weekLabel()).isEqualTo("2024-W28");
        // Should pick the max: 320W
        assertThat(week.bestEfforts().get("5min")).isEqualTo(320);
    }

    @Test
    void getWeeklyMmp_twoWeeks_returnsTwoEntries() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();
        OffsetDateTime week1 = LocalDate.of(2024, 7, 8)
                .atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime().plusHours(10);
        OffsetDateTime week2 = LocalDate.of(2024, 7, 15)
                .atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime().plusHours(10);

        ActivityCoreView a1 = ActivityCoreView.builder().id(id1).sportType("cycling").deviceWatts(true).startedAt(week1).build();
        ActivityCoreView a2 = ActivityCoreView.builder().id(id2).sportType("cycling").deviceWatts(true).startedAt(week2).build();

        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(a1, a2));

        BestEfforts curve = BestEfforts.fromJson(Map.of("efforts", Map.of("60", 400.0, "300", 280.0)));
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(id1, curve, id2, curve));

        List<WeeklyMmpDto> result = analyticsService.getWeeklyMmp(
                LocalDate.of(2024, 7, 1), LocalDate.of(2024, 7, 21));

        assertThat(result).hasSize(2);
        assertThat(result.get(0).weekStart()).isEqualTo(LocalDate.of(2024, 7, 8));
        assertThat(result.get(1).weekStart()).isEqualTo(LocalDate.of(2024, 7, 15));
        assertThat(result.get(0).bestEfforts().get("1min")).isEqualTo(400);
        assertThat(result.get(0).bestEfforts().get("5min")).isEqualTo(280);
    }

    @Test
    void getWeeklyMmp_activityWithoutPowerCurve_skipped() {
        UUID id1 = UUID.randomUUID();
        OffsetDateTime time = LocalDate.of(2024, 7, 8)
                .atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime().plusHours(10);

        ActivityCoreView a1 = ActivityCoreView.builder().id(id1).sportType("cycling").deviceWatts(true).startedAt(time).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(a1));
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of());

        List<WeeklyMmpDto> result = analyticsService.getWeeklyMmp(
                LocalDate.of(2024, 7, 1), LocalDate.of(2024, 7, 14));

        assertThat(result).isEmpty();
    }

}
