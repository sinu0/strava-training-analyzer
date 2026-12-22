package pl.strava.analizator.ai.application;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.core.io.ClassPathResource;

import pl.strava.analizator.ai.domain.AiTextKind;

/** The instructions in `resources/ai/`; `scripts/ai-eval` tests the same files. */
final class AiInstructions {

    private AiInstructions() {
    }

    static String of(AiTextKind kind) {
        return read("common") + "\n" + read(kind.name().toLowerCase(Locale.ROOT));
    }

    private static String read(String name) {
        try {
            return new ClassPathResource("ai/" + name + ".txt").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
