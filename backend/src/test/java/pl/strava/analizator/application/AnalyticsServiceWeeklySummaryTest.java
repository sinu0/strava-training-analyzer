package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class AnalyticsServiceWeeklySummaryTest {

    private final DailyMetricRepository dailyMetrics = mock(DailyMetricRepository.class);
    private final ActivityReadRepository activities = mock(ActivityReadRepository.class);
    // Wednesday 2026-09-09 in Warsaw
    private final AnalyticsService service = new AnalyticsService(Clock.fixed(Instant.parse("2026-09-09T10:00:00Z"), ZoneId.of("Europe/Warsaw")),
            dailyMetrics, activities, mock(ActivityMetricRepository.class), mock(AthleteProfileRepository.class), mock(DailySummaryRepository.class));

    @Test
    void weeklyLoadIsThePmcDailyLoadAndWeeksFollowTheRidersDate() {
        LocalDate monday = LocalDate.of(2026, 9, 7);
        // Monday 00:30 in Warsaw is still Sunday in UTC
        ActivityCoreView earlyMondayRide = ActivityCoreView.builder().id(UUID.randomUUID()).sportType("cycling")
                .startedAt(OffsetDateTime.parse("2026-09-06T22:30:00Z")).movingTimeSec(3600).build();
        when(activities.findCoresBetween(any(), any())).thenReturn(List.of(earlyMondayRide));
        when(dailyMetrics.findNumericSeries(eq("daily_tss"), any())).thenReturn(Map.of(
                monday, BigDecimal.valueOf(70), monday.plusDays(1), BigDecimal.valueOf(50))); // an HR-only ride on Tuesday

        var weeks = service.getWeeklySummaries(1);
        var thisWeek = weeks.stream().filter(week -> week.getWeekStart().equals(monday)).findFirst().orElseThrow();

        assertThat(thisWeek.getActivityCount()).isEqualTo(1);
        assertThat(thisWeek.getTotalTss()).isEqualByComparingTo("120");
    }

    @Test
    void aRideDayWithoutTssMakesTheWeeksLoadUnknown() {
        LocalDate monday = LocalDate.of(2026, 9, 7);
        ActivityCoreView measured = ActivityCoreView.builder().id(UUID.randomUUID()).sportType("cycling")
                .startedAt(OffsetDateTime.parse("2026-09-07T08:00:00Z")).build();
        ActivityCoreView unmeasured = ActivityCoreView.builder().id(UUID.randomUUID()).sportType("cycling")
                .startedAt(OffsetDateTime.parse("2026-09-08T08:00:00Z")).build();
        when(activities.findCoresBetween(any(), any())).thenReturn(List.of(measured, unmeasured));
        when(dailyMetrics.findNumericSeries(eq("daily_tss"), any())).thenReturn(Map.of(monday, BigDecimal.valueOf(70)));

        var thisWeek = service.getWeeklySummaries(1).stream().filter(week -> week.getWeekStart().equals(monday)).findFirst().orElseThrow();

        assertThat(thisWeek.getTotalTss()).isNull();
    }
}

