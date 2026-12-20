package pl.strava.analizator.weather.domain;

import java.util.UUID;

/** A user-saved place whose forecast is cached; {@code id} is null until saved. */
public record WeatherLocation(UUID id, String name, double latitude, double longitude, boolean active) {}
