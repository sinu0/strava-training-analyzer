package pl.strava.analizator.ai.domain;

/** The provider gave no usable answer; the app works on without the text. */
public class AiTextUnavailableException extends RuntimeException {

    public AiTextUnavailableException(String message) {
        super(message);
    }
}
