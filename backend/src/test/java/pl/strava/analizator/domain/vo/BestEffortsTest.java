package pl.strava.analizator.domain.vo;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

class BestEffortsTest {

    @Test
    void fromJsonParsesStringKeysAndNumericOrTextValuesAndSkipsGarbage() {
        BestEfforts curve = BestEfforts.fromJson(Map.of("efforts", Map.of("300", 310, "60", "400.5", "x", 1, "5", "n/a")));

        assertThat(curve.getEffort(300)).isEqualTo(310.0);
        assertThat(curve.getEffort(60)).isEqualTo(400.5);
        assertThat(curve.getEfforts()).containsOnlyKeys(60, 300);
        assertThat(curve.getEffort(1200)).isNull();
    }

    @Test
    void fromJsonWithoutEffortsIsEmpty() {
        assertThat(BestEfforts.fromJson(Map.of()).getEfforts()).isEmpty();
        assertThat(BestEfforts.fromJson(null).getEfforts()).isEmpty();
    }
}
