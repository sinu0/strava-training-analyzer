package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class ImportModeTest {

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "  ", "recent"})
    void noModeMeansRecent(String requested) {
        assertThat(ImportMode.parse(requested)).isEqualTo(ImportMode.RECENT);
    }

    @Test
    void parsesAnyCaseAndTrims() {
        assertThat(ImportMode.parse(" photos ")).isEqualTo(ImportMode.PHOTOS);
    }

    @Test
    void anUnknownModeNamesTheValidOnes() {
        assertThatThrownBy(() -> ImportMode.parse("everything"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("RECENT").hasMessageContaining("STREAMS");
    }
}
