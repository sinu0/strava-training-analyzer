package pl.strava.analizator.domain.form;

import java.util.List;
import java.util.Map;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.Segment;
import pl.strava.analizator.domain.model.SegmentEffort;

/** One ride with everything needed to describe its segment efforts; {@code weather} may be {@code null}. */
public record FormRide(Activity activity, List<SegmentEffort> efforts, Map<Long, Segment> segments, HourlyWeather weather) {
}
