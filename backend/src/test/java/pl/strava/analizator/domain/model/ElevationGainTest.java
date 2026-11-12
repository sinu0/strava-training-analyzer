package pl.strava.analizator.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

class ElevationGainTest {

    @Test
    void sumsClimbsAboveTheThreshold() {
        assertThat(ElevationGain.filteredAscent(List.of(200.0, 210.0, 230.0, 220.0, 250.0), 5.0))
                .isCloseTo(60.0, within(1e-9));
    }

    @Test
    void ignoresNoiseBelowTheThreshold() {
        assertThat(ElevationGain.filteredAscent(List.of(200.0, 203.0, 199.0, 203.0, 200.0, 204.0), 5.0)).isZero();
    }

    @Test
    void descentMovesTheReferenceDown() {
        // 200 → 180 resets the reference, so the climb back to 190 counts 10 m
        assertThat(ElevationGain.filteredAscent(List.of(200.0, 180.0, 190.0), 5.0)).isCloseTo(10.0, within(1e-9));
    }

    @Test
    void skipsNullsAndHandlesEmptyInput() {
        assertThat(ElevationGain.filteredAscent(Arrays.asList(null, 100.0, null, 120.0), 5.0))
                .isCloseTo(20.0, within(1e-9));
        assertThat(ElevationGain.filteredAscent(Arrays.asList(null, null), 5.0)).isZero();
        assertThat(ElevationGain.filteredAscent(List.of(), 5.0)).isZero();
    }
}
