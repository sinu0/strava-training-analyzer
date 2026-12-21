package pl.strava.analizator.reader.domain;

/** The page could not be turned into an article; {@link #reason()} says why, for the UI to explain. */
public class ArticleUnavailableException extends RuntimeException {

    public enum Reason { INVALID_URL, BLOCKED_ADDRESS, FETCH_FAILED, NOT_HTML, TOO_LARGE, NOTHING_READABLE }

    private final Reason reason;

    public ArticleUnavailableException(Reason reason, String message) {
        super(message);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
