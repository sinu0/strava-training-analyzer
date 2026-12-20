package pl.strava.analizator.weather.domain;

/** Measured or forecast conditions at one moment (km/h, mm, °C, WMO code). */
public record WeatherObservation(double temperature, double windSpeed, double precipitation, int weatherCode) {}
