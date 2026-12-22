package pl.strava.analizator.ai.application.dto;

import java.time.Instant;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A text written by the AI provider about a day or a ride. */
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class AiTextDto {
    /** False when the texts are switched off or there is nothing to write about: show nothing. */
    private boolean available;
    /** Null until the text is written, and again when its data has changed since. */
    private String summary;
    private List<String> points;
    private Instant createdAt;
}
