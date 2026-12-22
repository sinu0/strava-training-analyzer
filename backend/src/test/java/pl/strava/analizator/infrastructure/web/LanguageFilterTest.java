package pl.strava.analizator.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import pl.strava.analizator.domain.i18n.Lang;

class LanguageFilterTest {

    @ParameterizedTest
    @CsvSource({"en, Threshold", "'en-GB,en;q=0.9', Threshold", "pl, Próg", "de, Próg", ", Próg"})
    void answersInTheRequestedLanguageAndForgetsItAfterwards(String header, String expected) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        if (header != null) request.addHeader("Accept-Language", header);
        AtomicReference<String> text = new AtomicReference<>();

        new LanguageFilter().doFilter(request, new MockHttpServletResponse(),
                (req, res) -> text.set(Lang.of("Próg", "Threshold")));

        assertThat(text.get()).isEqualTo(expected);
        assertThat(Lang.of("Próg", "Threshold")).isEqualTo("Próg");
    }

    @Test
    void theLanguageInADownloadLinkWinsOverTheBrowsers() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v2/workouts/scheduled/1/export/zwo");
        request.addHeader("Accept-Language", "en");
        request.setParameter("lang", "pl");
        AtomicReference<String> text = new AtomicReference<>();

        new LanguageFilter().doFilter(request, new MockHttpServletResponse(),
                (req, res) -> text.set(Lang.of("Próg", "Threshold")));

        assertThat(text.get()).isEqualTo("Próg");
    }
}
