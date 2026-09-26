package pl.strava.analizator.domain.feedback;

import java.time.LocalDate;
import java.util.UUID;

/**
 * One rated session: its RPE and what should explain it. {@code intensity} is the intensity factor
 * (NP / FTP) for rides with measured power, else mean HR / HRmax; null when unknown.
 */
public record RpeSample(UUID activityId, LocalDate date, String sport, double minutes, Double intensity, int rpe) {
}
