package pl.strava.analizator.ai.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.AiText;
import pl.strava.analizator.ai.domain.AiTextKind;
import pl.strava.analizator.ai.domain.AiTextUnavailableException;
import pl.strava.analizator.ai.domain.port.AiModelPort;
import pl.strava.analizator.ai.domain.port.AiProviderConfigRepository;
import pl.strava.analizator.ai.domain.port.AiTextRepository;

class AiTextServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 9, 4);
    private static final AiAnswer GOOD = new AiAnswer("TSB wynosi -7.", List.of("Równowaga"));
    private static final AiAnswer INVENTED = new AiAnswer("TSB wynosi 40.", List.of());

    private final AiProviderConfigRepository providers = mock(AiProviderConfigRepository.class);
    private final AiModelPort model = mock(AiModelPort.class);
    private final DayFacts dayFacts = mock(DayFacts.class);
    private final RideFacts rideFacts = mock(RideFacts.class);
    private final MemoryTexts texts = new MemoryTexts();
    private final AiTextService service = new AiTextService(providers, texts, model, dayFacts, rideFacts,
            Clock.fixed(Instant.parse("2026-09-03T22:30:00Z"), ZoneId.of("Europe/Warsaw")));

    @BeforeEach
    void setUp() {
        provider("model-1", true);
        lenient().when(dayFacts.of(TODAY)).thenReturn(Optional.of("Świeżość (TSB): -7"));
        lenient().when(model.ask(any(), any(), any())).thenReturn(GOOD);
    }

    @Test
    void readingNeverAsksTheProvider() {
        assertThat(service.today().isAvailable()).isTrue();
        assertThat(service.today().getSummary()).isNull();
        verifyNoInteractions(model);
    }

    @Test
    void writesOnceAndThenReadsTheSavedText() {
        assertThat(service.writeToday().getSummary()).isEqualTo(GOOD.summary());
        assertThat(service.writeToday().getPoints()).isEqualTo(GOOD.points());
        assertThat(service.today().getSummary()).isEqualTo(GOOD.summary());

        verify(model, times(1)).ask(any(), contains("explain the athlete's day"), eq("DANE:\nŚwieżość (TSB): -7"));
    }

    @Test
    void newDataOrModelMakesTheTextOutOfDate() {
        service.writeToday();
        when(dayFacts.of(TODAY)).thenReturn(Optional.of("Świeżość (TSB): -8"));
        assertThat(service.today().getSummary()).isNull();

        when(dayFacts.of(TODAY)).thenReturn(Optional.of("Świeżość (TSB): -7"));
        provider("model-2", true);
        assertThat(service.today().getSummary()).isNull();
    }

    @Test
    void switchedOffSendsNothingAndShowsNothing() {
        service.writeToday();
        provider("model-1", false);

        assertThat(service.today().isAvailable()).isFalse();
        assertThat(service.writeToday().isAvailable()).isFalse();
        verify(model, times(1)).ask(any(), any(), any());
    }

    @Test
    void noProviderNoText() {
        when(providers.find()).thenReturn(Optional.empty());

        assertThat(service.writeToday().isAvailable()).isFalse();
        verify(dayFacts, never()).of(any());
    }

    @Test
    void asksAgainWhenANumberIsInvented() {
        when(model.ask(any(), any(), any())).thenReturn(INVENTED, GOOD);

        assertThat(service.writeToday().getSummary()).isEqualTo(GOOD.summary());
    }

    @Test
    void neverSavesInventedNumbers() {
        when(model.ask(any(), any(), any())).thenReturn(INVENTED);

        assertThatThrownBy(service::writeToday).isInstanceOf(AiTextUnavailableException.class);
        assertThat(service.today().getSummary()).isNull();
        verify(model, times(2)).ask(any(), any(), any());
    }

    @Test
    void ridesHaveTheirOwnTextsAndInstructions() {
        UUID ride = UUID.randomUUID();
        UUID walk = UUID.randomUUID();
        when(rideFacts.of(ride)).thenReturn(Optional.of("TSB: -7"));
        when(rideFacts.of(walk)).thenReturn(Optional.empty());

        assertThat(service.writeRide(ride).getSummary()).isEqualTo(GOOD.summary());
        verify(model).ask(any(), contains("comment on a finished ride"), any());
        assertThat(service.ride(ride).getSummary()).isEqualTo(GOOD.summary());
        assertThat(service.writeRide(walk).isAvailable()).isFalse();
        assertThat(service.today().getSummary()).isNull();
    }

    private void provider(String modelName, boolean enabled) {
        when(providers.find()).thenReturn(Optional.of(new AiProviderConfig("https://api.example.com/v1", modelName, "key-1", enabled)));
    }

    private static class MemoryTexts implements AiTextRepository {
        private final Map<String, AiText> saved = new HashMap<>();

        @Override
        public Optional<AiText> find(AiTextKind kind, String subject) {
            return Optional.ofNullable(saved.get(kind + subject));
        }

        @Override
        public void save(AiText text) {
            saved.put(text.kind() + text.subject(), text);
        }
    }
}
