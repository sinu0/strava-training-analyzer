package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

class WeeklyBudgetServiceTest {

    private static final ZoneId ZONE = ZoneId.of("Europe/Warsaw");
    private final Clock clock = Clock.fixed(Instant.parse("2026-11-11T10:00:00Z"), ZONE);
    private final WeeklyBudgetService service = new WeeklyBudgetService(clock);

    @Test
    void eventInMoreThanAMonthIsNotTapered() {
        // 33 days = 1 month + 2 days; Period.getDays() would say 2 and trigger the taper
        LocalDate event = LocalDate.now(clock).plusDays(33);

        assertThat(service.getWeeklyBudget(50, event).getOptimalTss()).isEqualTo(350);
    }

    @Test
    void eventWithinAWeekHalvesTheBudget() {
        assertThat(service.getWeeklyBudget(50, LocalDate.now(clock).plusDays(5)).getOptimalTss()).isEqualTo(175);
    }

    @Test
    void weekIsTakenFromTheClock() {
        assertThat(service.getWeeklyBudget(50, null).getWeekStart()).isEqualTo("2026-11-09");
    }
}
