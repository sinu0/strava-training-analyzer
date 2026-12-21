package pl.strava.analizator.form.application;

/** The ML module is switched off ({@code ML_ENABLED=false}). */
public class FormModelDisabledException extends RuntimeException {

    public FormModelDisabledException() {
        super("ML module is disabled (ML_ENABLED=false)");
    }
}
