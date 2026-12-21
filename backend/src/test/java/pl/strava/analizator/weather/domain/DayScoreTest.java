package pl.strava.analizator.weather.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

class DayScoreTest {

    // the best hours are 08–10; later ones are good but worse
    private static final List<HourScore> HOURS = IntStream.range(0, 24)
            .mapToObj(h -> new HourScore(String.format("%02d:00", h), h == 8 || h == 9 ? 95 : h >= 16 && h <= 17 ? 80 : 40,
                    15, 10, 0, 1, null, null))
            .toList();

    @Test
    void picksTheDaysBestTwoHours() {
        assertThat(DayScore.of(HOURS).bestWindowStart()).isEqualTo("08:00");
    }

    @Test
    void todaysWindowStartsNoEarlierThanNow() {
        DayScore afternoon = DayScore.of(HOURS, 15);

        assertThat(afternoon.bestWindowStart()).isEqualTo("16:00");
        assertThat(afternoon.bestWindowEnd()).isEqualTo("18:00");
    }
}
