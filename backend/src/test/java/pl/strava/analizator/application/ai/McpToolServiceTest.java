package pl.strava.analizator.application.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.ai.AiTool;
import pl.strava.analizator.domain.ai.ToolCall;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.model.Activity;

@ExtendWith(MockitoExtension.class)
class McpToolServiceTest {

    @Mock private AthleteProfileRepository athleteProfileRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private DailyMetricRepository dailyMetricRepository;
    @Mock private pl.strava.analizator.application.AnalyticsService analyticsService;

    private McpToolService service;

    @BeforeEach
    void setUp() {
        service = new McpToolService(athleteProfileRepository, activityRepository, dailyMetricRepository, java.time.Clock.systemDefaultZone(), analyticsService);
    }

    @Test
    void aiHasNoRawSqlAccessToTheDatabase() {
        assertThat(service.getToolDefinitions()).extracting(AiTool::name)
                .doesNotContain("describe_training_database_schema", "query_training_database");

        var result = service.execute(new ToolCall("1", "query_training_database",
                Map.of("sql", "select * from athlete_profile")), null);

        assertThat(result.content()).isEqualTo("Unknown tool: query_training_database");
    }

    @Test
    void execute_getRecentActivities_includesRecencyLabel() {
        UUID activityId = UUID.randomUUID();
        OffsetDateTime startedAt = OffsetDateTime.now(ZoneOffset.UTC).minusDays(4);
        when(activityRepository.findByStartedAtBetween(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(List.of(Activity.builder()
                        .id(activityId)
                        .startedAt(startedAt)
                        .sportType("Ride")
                        .name("Morning Ride")
                        .movingTimeSec(3600)
                        .build()));

        var result = service.execute(new ToolCall("1", "get_recent_activities", Map.of("days", 14)), null);

        assertThat(result.content()).contains("4d ago");
        assertThat(result.content()).contains("Morning Ride");
    }

    @Test
    void recentActivitiesAreDatedAndAgedOnTheRidersLocalDay() {
        // 00:30 in Warsaw on 5 May is 22:30 UTC on 4 May; at 08:00 Warsaw that ride is today's
        var warsaw = java.time.ZoneId.of("Europe/Warsaw");
        var local = new McpToolService(athleteProfileRepository, activityRepository, dailyMetricRepository,
                java.time.Clock.fixed(java.time.Instant.parse("2026-05-05T06:00:00Z"), warsaw), analyticsService);
        when(activityRepository.findByStartedAtBetween(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(List.of(Activity.builder().id(UUID.randomUUID()).sportType("Ride").name("Night Ride")
                        .startedAt(OffsetDateTime.parse("2026-05-04T22:30:00Z")).movingTimeSec(1800).build()));

        var result = local.execute(new ToolCall("1", "get_recent_activities", Map.of("days", 14)), null);

        assertThat(result.content()).contains("[2026-05-05, today]");
    }

    @Test
    void powerCurveIsTheMeasuredBestOfTheWindowFromAnalytics() {
        when(analyticsService.getPowerCurve(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(pl.strava.analizator.application.dto.PowerCurveDto.builder().efforts(Map.of(5, 950.4, 1200, 281.0)).build());

        var result = service.execute(new ToolCall("1", "get_power_curve", Map.of("days", 30)), null);

        assertThat(result.content()).contains("5s: 950 W").contains("20min: 281 W");
    }

    @Test
    void execute_getWeeklyStats_includesTssColumn() {
        OffsetDateTime startedAt = OffsetDateTime.now(ZoneOffset.UTC).minusDays(2);
        when(activityRepository.findByStartedAtBetween(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(List.of(Activity.builder()
                        .id(UUID.randomUUID())
                        .startedAt(startedAt)
                        .sportType("Ride")
                        .movingTimeSec(5400)
                        .distanceM(BigDecimal.valueOf(40000))
                        .build()));

        TreeMap<java.time.LocalDate, BigDecimal> dailyTss = new TreeMap<>();
        dailyTss.put(startedAt.toLocalDate(), BigDecimal.valueOf(88));
        when(dailyMetricRepository.findNumericSeries(eq("daily_tss"), org.mockito.ArgumentMatchers.any()))
                .thenReturn(dailyTss);

        var result = service.execute(new ToolCall("1", "get_weekly_stats", Map.of("weeks", 2)), null);

        assertThat(result.content()).contains("TSS");
        assertThat(result.content()).containsPattern("88[,.]0");
    }

    @Test
    void pmcWithoutAtlAndTsbShowsThemAsUnknownNotZero() {
        LocalDate day = LocalDate.now().minusDays(1);
        when(dailyMetricRepository.findNumericSeries(eq("ctl"), any())).thenReturn(Map.of(day, BigDecimal.valueOf(55)));
        when(dailyMetricRepository.findNumericSeries(eq("atl"), any())).thenReturn(Map.of());
        when(dailyMetricRepository.findNumericSeries(eq("tsb"), any())).thenReturn(Map.of());

        var result = service.execute(new ToolCall("1", "get_pmc_data", Map.of("days", 14)), null);

        assertThat(result.content()).contains(day.toString()).contains("55").contains("—").doesNotContain(" 0 ");
    }

    @Test
    void aFailingRepositoryIsReportedAsAnErrorNotAsMissingData() {
        when(dailyMetricRepository.findNumericSeries(eq("ctl"), any())).thenThrow(new IllegalStateException("db down"));

        var result = service.execute(new ToolCall("1", "get_pmc_data", Map.of("days", 14)), null);

        assertThat(result.content()).startsWith("TOOL ERROR").doesNotContain("not available").doesNotContain("db down");
    }
}
