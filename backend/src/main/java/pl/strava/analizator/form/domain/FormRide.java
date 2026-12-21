package pl.strava.analizator.form.domain;

import pl.strava.analizator.domain.form.HourlyWeather;

import java.util.List;
import java.util.Map;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.quality.domain.SensorTrust;

/**
 * One ride with everything needed to describe its segment efforts; {@code weather} may be {@code null}.
 * Sensor trust decides whether measured power and heart rate may be used (and how much power counts).
 */
public record FormRide(Activity activity, List<SegmentEffort> efforts, Map<Long, Segment> segments, HourlyWeather weather,
                       SensorTrust powerTrust, SensorTrust hrTrust) {

    public FormRide(Activity activity, List<SegmentEffort> efforts, Map<Long, Segment> segments, HourlyWeather weather) {
        this(activity, efforts, segments, weather, SensorTrust.TRUSTED, SensorTrust.TRUSTED);
    }
}
