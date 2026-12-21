package pl.strava.analizator.gamification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;

@ExtendWith(MockitoExtension.class)
class StreakServiceTest {

    @Mock
    private ActivityRepository activityRepository;
    @Mock
    private ActivityReadRepository activityReadRepository;

    private StreakService serviceOn(String isoDate) {
        return new StreakService(activityRepository, activityReadRepository, Clock.fixed(Instant.parse(isoDate + "T12:00:00Z"), ZoneOffset.UTC));
    }

    private static OffsetDateTime start(int y, int m, int d) {
        return OffsetDateTime.of(y, m, d, 9, 0, 0, 0, ZoneOffset.UTC);
    }

    private static ActivityCoreView at(int y, int m, int d) {
        return ActivityCoreView.builder().startedAt(OffsetDateTime.of(y, m, d, 9, 0, 0, 0, ZoneOffset.UTC)).build();
    }

    @Test
    void streakStatsCountsLongestCurrentAndDistinctDays() {
        // Jan 1-3 (3 days, one day has two rides), gap, Jan 10-11 (2 days)
        when(activityRepository.findAllStartTimes()).thenReturn(List.of(
                start(2024, 1, 1), start(2024, 1, 2), start(2024, 1, 2), start(2024, 1, 3),
                start(2024, 1, 10), start(2024, 1, 11)));

        Map<String, Object> stats = serviceOn("2024-01-12").getStreakStats();

        assertThat(stats).containsEntry("totalActiveDays", 5)
                .containsEntry("longestStreak", 3)
                .containsEntry("currentStreak", 2);
    }

    @Test
    void lateEveningUtcRideCountsOnTheRidersLocalDay() {
        // 22:30Z on Sep 6 is 00:30 on Sep 7 in Warsaw (UTC+2)
        when(activityRepository.findAllStartTimes()).thenReturn(List.of(OffsetDateTime.parse("2026-09-06T22:30:00Z")));
        Clock warsaw = Clock.fixed(Instant.parse("2026-09-07T10:00:00Z"), java.time.ZoneId.of("Europe/Warsaw"));

        assertThat(new StreakService(activityRepository, activityReadRepository, warsaw).getStreakStats())
                .containsEntry("currentStreak", 1);
    }

    @Test
    void streakStatsEmptyGivesZeros() {
        when(activityRepository.findAllStartTimes()).thenReturn(List.of());

        assertThat(serviceOn("2024-01-12").getStreakStats())
                .containsEntry("totalActiveDays", 0)
                .containsEntry("longestStreak", 0)
                .containsEntry("currentStreak", 0);
    }

    @Test
    void streakCrossesMonthAndYearBoundary() {
        when(activityRepository.findAllStartTimes()).thenReturn(List.of(start(2023, 12, 31), start(2024, 1, 1)));

        assertThat(serviceOn("2024-01-01").getStreakStats())
                .containsEntry("longestStreak", 2)
                .containsEntry("currentStreak", 2);
    }

    @SuppressWarnings("unchecked")
    @Test
    void calendarLevelsAreRideCountCappedAtFour() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(
                at(2024, 1, 2), at(2024, 1, 2),
                at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3)));

        Map<String, Object> cal = serviceOn("2024-06-01").getActivityCalendar(2024);

        List<Map<String, Object>> weeks = (List<Map<String, Object>>) cal.get("weeks");
        assertThat(cal).containsEntry("year", 2024);
        assertThat(weeks).hasSize(53); // 2024-01-01 (Mon) .. week of 2024-12-30
        List<Map<String, Object>> firstWeek = (List<Map<String, Object>>) weeks.get(0).get("days");
        assertThat(firstWeek.get(0)).containsEntry("date", "2024-01-01").containsEntry("level", 0);
        assertThat(firstWeek.get(1)).containsEntry("date", "2024-01-02").containsEntry("level", 2);
        assertThat(firstWeek.get(2)).containsEntry("date", "2024-01-03").containsEntry("level", 4);
    }

    @Test
    void aStreakThatEndedLongAgoIsNotCurrent() {
        when(activityRepository.findAllStartTimes()).thenReturn(List.of(start(2020, 1, 1), start(2020, 1, 2)));

        assertThat(serviceOn("2025-06-01").getStreakStats())
                .containsEntry("currentStreak", 0)
                .containsEntry("longestStreak", 2);
    }

    @SuppressWarnings("unchecked")
    @Test
    void calendarStartsOnTheMondayBeforeTheFirstOfJanuary() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(at(2025, 1, 1)));

        List<Map<String, Object>> weeks = (List<Map<String, Object>>) serviceOn("2025-06-01").getActivityCalendar(2025).get("weeks");
        List<Map<String, Object>> firstWeek = (List<Map<String, Object>>) weeks.get(0).get("days");

        assertThat(firstWeek.get(0)).containsEntry("date", "2024-12-30").containsEntry("level", 0);
        assertThat(firstWeek.get(2)).containsEntry("date", "2025-01-01").containsEntry("level", 1);
    }
}
