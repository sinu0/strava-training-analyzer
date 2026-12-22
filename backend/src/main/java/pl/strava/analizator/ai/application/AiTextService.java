package pl.strava.analizator.ai.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.ai.application.dto.AiTextDto;
import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.AiText;
import pl.strava.analizator.ai.domain.AiTextKind;
import pl.strava.analizator.ai.domain.AiTextUnavailableException;
import pl.strava.analizator.ai.domain.NumberCheck;
import pl.strava.analizator.ai.domain.port.AiModelPort;
import pl.strava.analizator.ai.domain.port.AiProviderConfigRepository;
import pl.strava.analizator.ai.domain.port.AiTextRepository;

/** The explanation of today and the comments on rides. AI only words numbers computed elsewhere in the app. */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiTextService {

    private static final int ATTEMPTS = 2;

    private final AiProviderConfigRepository providers;
    private final AiTextRepository texts;
    private final AiModelPort model;
    private final DayFacts dayFacts;
    private final RideFacts rideFacts;
    private final Clock clock;

    /** The saved text; asks nobody and costs nothing. */
    public AiTextDto today() {
        return saved(todaySubject());
    }

    public AiTextDto ride(UUID id) {
        return saved(rideSubject(id));
    }

    /** The saved text, or a new one when there is none for the current data. */
    public AiTextDto writeToday() {
        return write(todaySubject());
    }

    public AiTextDto writeRide(UUID id) {
        return write(rideSubject(id));
    }

    private Subject todaySubject() {
        LocalDate today = LocalDate.now(clock);
        return new Subject(AiTextKind.DAY, today.toString(), () -> dayFacts.of(today));
    }

    private Subject rideSubject(UUID id) {
        return new Subject(AiTextKind.RIDE, id.toString(), () -> rideFacts.of(id));
    }

    private AiTextDto saved(Subject subject) {
        return request(subject).map(request -> find(request).map(AiTextService::toDto)
                .orElseGet(() -> new AiTextDto(true, null, null, null))).orElseGet(AiTextDto::new);
    }

    /** One at a time: a second tab waits and gets the text the first one paid for. Not transactional: a slow provider must not hold a connection. */
    private synchronized AiTextDto write(Subject subject) {
        return request(subject).map(request -> toDto(find(request).orElseGet(() -> ask(request)))).orElseGet(AiTextDto::new);
    }

    private Optional<Request> request(Subject subject) {
        return providers.find().filter(AiProviderConfig::isTextsEnabled).flatMap(provider -> subject.facts().get()
                .map(facts -> new Request(subject, provider, AiInstructions.of(subject.kind()), facts)));
    }

    private Optional<AiText> find(Request request) {
        return texts.find(request.subject().kind(), request.subject().id()).filter(text -> text.inputHash().equals(request.hash()));
    }

    private AiText ask(Request request) {
        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            AiAnswer answer = model.ask(request.provider(), request.instructions(), "DANE:\n" + request.facts());
            List<String> invented = NumberCheck.unsupported(answer.text(), request.facts());
            if (invented.isEmpty()) {
                AiText text = new AiText(request.subject().kind(), request.subject().id(), request.hash(), answer, clock.instant());
                texts.save(text);
                return text;
            }
            log.warn("AI text about {} {} rejected: numbers not in the data {}", request.subject().kind(), request.subject().id(), invented);
        }
        throw new AiTextUnavailableException("The AI answer has numbers that are not in the data");
    }

    private static AiTextDto toDto(AiText text) {
        return new AiTextDto(true, text.answer().summary(), text.answer().points(), text.createdAt());
    }

    private record Subject(AiTextKind kind, String id, Supplier<Optional<String>> facts) {
    }

    private record Request(Subject subject, AiProviderConfig provider, String instructions, String facts) {

        String hash() {
            try {
                String input = String.join("\n", provider.getModel(), instructions, facts);
                return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8)));
            } catch (NoSuchAlgorithmException e) {
                throw new IllegalStateException(e);
            }
        }
    }
}
