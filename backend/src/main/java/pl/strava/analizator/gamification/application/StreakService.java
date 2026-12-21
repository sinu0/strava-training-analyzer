package pl.strava.analizator.gamification.application;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;

@Service
@RequiredArgsConstructor
public class StreakService {

    private final ActivityRepository activityRepository;
    private final ActivityReadRepository activityReadRepository;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Map<String, Object> getActivityCalendar(int year) {
        LocalDate start = LocalDate.of(year, 1, 1);
        LocalDate end = LocalDate.of(year, 12, 31);

        List<ActivityCoreView> activities = activityReadRepository.findCoresBetween(
                start.atStartOfDay(clock.getZone()).toOffsetDateTime(),
                end.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime());

        Set<LocalDate> activeDays = activities.stream()
                .filter(a -> a.getStartedAt() != null)
                .map(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                .collect(Collectors.toSet());

        Map<LocalDate, Double> ridesByDay = new LinkedHashMap<>();
        for (var a : activities) {
            if (a.getStartedAt() != null) {
                LocalDate day = a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
                ridesByDay.merge(day, 1.0, Double::sum);
            }
        }

        List<Map<String, Object>> weeks = new ArrayList<>();
        // the first week starts on the Monday on or before 1 January, so 1 January is never cut off
        LocalDate weekStart = start.with(DayOfWeek.MONDAY);

        while (weekStart.isBefore(end) || weekStart.equals(end)) {
            List<Map<String, Object>> days = new ArrayList<>();
            for (int d = 0; d < 7; d++) {
                LocalDate date = weekStart.plusDays(d);
                int level = 0;
                if (activeDays.contains(date)) {
                    level = (int) Math.min(4, ridesByDay.getOrDefault(date, 0.0));
                }
                days.add(Map.of("date", date.toString(), "level", level));
            }
            weeks.add(Map.of("days", days));
            weekStart = weekStart.plusWeeks(1);
        }

        return Map.of("year", year, "weeks", weeks);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getStreakStats() {
        Set<LocalDate> activeDays = activityRepository.findAllStartTimes().stream()
                .filter(Objects::nonNull)
                .map(t -> t.atZoneSameInstant(clock.getZone()).toLocalDate())
                .collect(Collectors.toSet());

        List<LocalDate> sorted = new ArrayList<>(activeDays);
        sorted.sort(null);

        int currentStreak = 0;
        LocalDate today = LocalDate.now(clock);
        // a streak is current only while its last ride was today or yesterday
        if (!sorted.isEmpty() && !sorted.getLast().isBefore(today.minusDays(1))) {
            currentStreak = 1;
            for (int i = sorted.size() - 1; i > 0; i--) {
                if (sorted.get(i).equals(sorted.get(i - 1).plusDays(1))) {
                    currentStreak++;
                } else {
                    break;
                }
            }
        }

        return Map.of(
                "currentStreak", currentStreak,
                "longestStreak", longestRun(sorted),
                "totalActiveDays", activeDays.size()
        );
    }

    /** Longest run of consecutive days among the given distinct days. */
    static int longestRun(java.util.Collection<LocalDate> days) {
        List<LocalDate> sorted = days.stream().distinct().sorted().toList();
        int longest = 0;
        int streak = 0;
        for (int i = 0; i < sorted.size(); i++) {
            streak = i > 0 && sorted.get(i).equals(sorted.get(i - 1).plusDays(1)) ? streak + 1 : 1;
            longest = Math.max(longest, streak);
        }
        return longest;
    }
}
