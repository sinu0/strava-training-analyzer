package pl.strava.analizator.application;

/**
 * The external source no longer has this activity (deleted or made private: 404). It concerns one activity only,
 * unlike an authorisation failure, so a backfill may skip it and go on.
 */
public class SourceActivityNotFoundException extends RuntimeException {

    public SourceActivityNotFoundException(String message, Throwable cause) {
        super(message, cause);
    }
}
