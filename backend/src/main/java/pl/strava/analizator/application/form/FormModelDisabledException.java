package pl.strava.analizator.application.form;

/** The ML module is switched off ({@code ML_ENABLED=false}). */
public class FormModelDisabledException extends RuntimeException {

    public FormModelDisabledException() {
        super("ML module is disabled (ML_ENABLED=false)");
    }
}
