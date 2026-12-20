package pl.strava.analizator.application;

/** A requested resource does not exist; the web layer maps it to HTTP 404. */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
