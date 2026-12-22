package pl.strava.analizator.ai.domain;

import java.util.List;

public record AiAnswer(String summary, List<String> points) {

    public String text() {
        return summary + "\n" + String.join("\n", points);
    }
}
