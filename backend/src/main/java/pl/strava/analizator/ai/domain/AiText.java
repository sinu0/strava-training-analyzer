package pl.strava.analizator.ai.domain;

import java.time.Instant;

/**
 * A saved text about one day or ride.
 *
 * @param subject   the date or the activity id
 * @param inputHash of the model, the instructions and the facts: when any of them changes the text is out of date
 */
public record AiText(AiTextKind kind, String subject, String inputHash, AiAnswer answer, Instant createdAt) {
}
