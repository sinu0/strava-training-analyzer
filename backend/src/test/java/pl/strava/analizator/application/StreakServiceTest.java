package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.port.ActivityRepository;

@ExtendWith(MockitoExtension.class)
class StreakServiceTest {

    @Mock
    private ActivityRepository activityRepository;

    @InjectMocks
    private StreakService service;

    private static Activity at(int y, int m, int d) {
        return Activity.builder().startedAt(OffsetDateTime.of(y, m, d, 9, 0, 0, 0, ZoneOffset.UTC)).build();
    }

    @Test
    void streakStatsCountsLongestCurrentAndDistinctDays() {
        // Jan 1-3 (3 days, one day has two rides), gap, Jan 10-11 (2 days)
        when(activityRepository.findAll()).thenReturn(List.of(
                at(2024, 1, 1), at(2024, 1, 2), at(2024, 1, 2), at(2024, 1, 3),
                at(2024, 1, 10), at(2024, 1, 11)));

        Map<String, Object> stats = service.getStreakStats();

        assertThat(stats).containsEntry("totalActiveDays", 5)
                .containsEntry("longestStreak", 3)
                .containsEntry("currentStreak", 2);
    }

    @Test
    void streakStatsEmptyAndNullStartedAtGiveZeros() {
        when(activityRepository.findAll()).thenReturn(List.of(Activity.builder().build()));

        assertThat(service.getStreakStats())
                .containsEntry("totalActiveDays", 0)
                .containsEntry("longestStreak", 0)
                .containsEntry("currentStreak", 0);
    }

    @Test
    void streakCrossesMonthAndYearBoundary() {
        when(activityRepository.findAll()).thenReturn(List.of(at(2023, 12, 31), at(2024, 1, 1)));

        assertThat(service.getStreakStats())
                .containsEntry("longestStreak", 2)
                .containsEntry("currentStreak", 2);
    }

    @SuppressWarnings("unchecked")
    @Test
    void calendarLevelsAreRideCountCappedAtFour() {
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(
                at(2024, 1, 2), at(2024, 1, 2),
                at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3), at(2024, 1, 3)));

        Map<String, Object> cal = service.getActivityCalendar(2024);

        List<Map<String, Object>> weeks = (List<Map<String, Object>>) cal.get("weeks");
        assertThat(cal).containsEntry("year", 2024);
        assertThat(weeks).hasSize(53); // 2024-01-01 (Mon) .. week of 2024-12-30
        List<Map<String, Object>> firstWeek = (List<Map<String, Object>>) weeks.get(0).get("days");
        assertThat(firstWeek.get(0)).containsEntry("date", "2024-01-01").containsEntry("level", 0);
        assertThat(firstWeek.get(1)).containsEntry("date", "2024-01-02").containsEntry("level", 2);
        assertThat(firstWeek.get(2)).containsEntry("date", "2024-01-03").containsEntry("level", 4);
    }
}
