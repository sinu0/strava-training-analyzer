package pl.strava.analizator.quality.domain;

import java.time.LocalDate;

public record RideCalibration(LocalDate date, double ratio) {
}
