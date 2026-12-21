package pl.strava.analizator.domain.ai;

/** Outcome of one tiny request to the provider; `message` is the provider's own explanation, or null. */
public record AiConnectionCheck(Status status, String message) {

    public enum Status { OK, BAD_KEY, NOT_FOUND, REJECTED, UNREACHABLE }
}
