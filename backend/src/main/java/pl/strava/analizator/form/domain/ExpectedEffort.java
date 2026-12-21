package pl.strava.analizator.form.domain;

/** Out-of-sample model expectation for one effort, in log units; {@code null} when not predicted. */
public record ExpectedEffort(Double logSpeed, Double logPower) {
}
