package pl.strava.analizator.feedback.domain;

import java.time.LocalDate;
import java.util.UUID;

/**
 * One rated session: its RPE and what should explain it. {@code intensityFactor} is NP / FTP of a ride with
 * measured power, {@code hrShare} mean HR / HRmax of any other session; the two scales differ (an easy hour is
 * IF 0.60 but 70 % HRmax), so at most one is set. Both null when unknown.
 */
public record RpeSample(UUID activityId, LocalDate date, String sport, double minutes, Double intensityFactor,
                        Double hrShare, int rpe) {
}
