package pl.strava.analizator.domain.quality;

import java.time.LocalDate;

public record RideCalibration(LocalDate date, double ratio) {
}
