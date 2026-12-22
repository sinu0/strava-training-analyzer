package pl.strava.analizator.ai.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class NumberCheckTest {

    private static final String FACTS = """
            Czas (min): 243
            TSS: 244
            Świeżość (TSB): -35
            Współczynnik intensywności IF: 0.78
            Rozjazd tętna i mocy (%): 9.3
            Opis: Sweet Spot 3×15
            """;

    @ParameterizedTest
    @ValueSource(strings = {
            "TSB wynosi -35", "IF 0,78", "78 % progu", "rozjazd 9,3 %", "rozjazd około 9 %", "243 min, czyli 4:03 h",
            "około 240 TSS", "3×15", "jedź w strefie 2", "trzymaj Z2-Z3", "bez liczb"})
    void acceptsNumbersFromTheFacts(String answer) {
        assertThat(NumberCheck.unsupported(answer, FACTS)).isEmpty();
    }

    @Test
    void reportsInventedNumbers() {
        assertThat(NumberCheck.unsupported("TSS 250, spadek o 12,5 % i 5:30 h jazdy", FACTS)).containsExactly("250", "12,5", "5:30");
    }

    @Test
    void onlyMinutesTurnIntoHours() {
        assertThat(NumberCheck.unsupported("2 dni", "TSS: 120")).containsExactly("2");
        assertThat(NumberCheck.unsupported("2 godziny", "Czas (min): 120")).isEmpty();
    }
}
