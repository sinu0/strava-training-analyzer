package pl.strava.analizator.ai.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class JudgementsTest {

    @ParameterizedTest
    @CsvSource({"5,świeżość", "4.9,równowaga", "-10,równowaga", "-10.1,zmęczenie", "-25,zmęczenie", "-25.1,duże zmęczenie"})
    void freshness(double tsb, String expected) {
        assertThat(Judgements.freshness(tsb)).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"121,więcej niż zwykle", "120,tyle co zwykle", "80,tyle co zwykle", "79,mniej niż zwykle"})
    void againstUsual(double value, String expected) {
        assertThat(Judgements.againstUsual(value, 100.0)).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"0.64,lekka", "0.65,umiarkowana", "0.85,ciężka", "1.0,bardzo ciężka"})
    void intensity(double value, String expected) {
        assertThat(Judgements.intensity(value)).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"5,dobra", "10,umiarkowana", "10.1,słaba"})
    void endurance(double value, String expected) {
        assertThat(Judgements.endurance(value)).isEqualTo(expected);
    }

    @Test
    void decouplingNeedsASteadyRide() {
        assertThat(Judgements.meaningfulDecoupling(9.3, 0.78, 1.2)).isEqualTo(9.3);
        assertThat(Judgements.meaningfulDecoupling(9.3, null, null)).isEqualTo(9.3);
        assertThat(Judgements.meaningfulDecoupling(-2.0, 0.78, 1.2)).isNull();
        assertThat(Judgements.meaningfulDecoupling(9.3, 0.6, 1.2)).isNull();
        assertThat(Judgements.meaningfulDecoupling(9.3, 0.78, 1.31)).isNull();
    }

    @Test
    void nothingToJudge() {
        assertThat(Judgements.freshness(null)).isNull();
        assertThat(Judgements.againstUsual(100.0, 0.0)).isNull();
        assertThat(Judgements.intensity(null)).isNull();
        assertThat(Judgements.endurance(null)).isNull();
    }
}
