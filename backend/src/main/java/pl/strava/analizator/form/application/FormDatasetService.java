package pl.strava.analizator.form.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.quality.application.SensorQualityService;
import pl.strava.analizator.quality.application.SensorTrustSnapshot;
import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormRide;
import pl.strava.analizator.form.domain.FormSampleBuilder;
import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.segments.domain.ActivitySegmentStats;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityWeatherRepository;
import pl.strava.analizator.domain.port.HistoricalWeatherPort;
import pl.strava.analizator.segments.domain.port.SegmentRepository;
import pl.strava.analizator.quality.domain.SensorType;

/**
 * Collects form-model rows from all cycling rides with segment efforts, oldest first, and backfills
 * historical weather for rides that do not have it yet. Rides are loaded one at a time (streams are large).
 */
@Service
@RequiredArgsConstructor
public class FormDatasetService {

    static final String SPORT_TYPE = "cycling";
    private static final Logger log = LoggerFactory.getLogger(FormDatasetService.class);
    private static final OffsetDateTime EARLIEST = OffsetDateTime.of(2000, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);
    private static final int PAGE_SIZE = 100;

    private final ActivityReadRepository activityReadRepository;
    private final ActivityRepository activityRepository;
    private final SegmentRepository segmentRepository;
    private final ActivityWeatherRepository weatherRepository;
    private final HistoricalWeatherPort historicalWeather;
    private final SensorQualityService sensorQualityService;
    private final Clock clock;

    public List<FormEffortSample> buildSamples() {
        List<ActivityCoreView> rides = ridesWithSegments();
        SensorTrustSnapshot trust = sensorQualityService.snapshot();
        int excluded = 0;
        Set<UUID> withWeather = weatherRepository.findActivityIdsWithWeather();
        Map<Long, Segment> segments = new HashMap<>();
        FormSampleBuilder builder = new FormSampleBuilder(clock.getZone());
        List<FormEffortSample> samples = new ArrayList<>();

        for (ActivityCoreView ride : rides) {
            List<SegmentEffort> efforts = segmentRepository.findEffortsByActivity(ride.getId());
            if (efforts.isEmpty()) {
                continue;
            }
            Activity activity = activityRepository.findById(ride.getId()).orElse(null);
            if (activity == null) {
                continue;
            }
            // indoor and virtual rides have no road conditions to compare; e-bikes add motor power
            if (activity.isIndoor() || activity.isEBike()) {
                excluded++;
                continue;
            }
            efforts.stream().map(SegmentEffort::getSegmentId).distinct()
                    .filter(id -> id != null && !segments.containsKey(id))
                    .forEach(id -> segmentRepository.findSegment(id).ifPresent(segment -> segments.put(id, segment)));
            HourlyWeather weather = withWeather.contains(activity.getId())
                    ? weatherRepository.findByActivityIds(Set.of(activity.getId())).get(activity.getId())
                    : fetchWeather(activity, efforts, segments);
            LocalDate day = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
            samples.addAll(builder.add(new FormRide(activity, efforts, segments, weather,
                    trust.trust(activity.getId(), day, SensorType.POWER), trust.trust(activity.getId(), day, SensorType.HR))));
        }
        log.info("Form dataset: {} effort rows from {} rides ({} indoor/virtual/e-bike excluded)",
                samples.size(), rides.size(), excluded);
        return samples;
    }

    private List<ActivityCoreView> ridesWithSegments() {
        List<ActivityCoreView> rides = new ArrayList<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(SPORT_TYPE, null, EARLIEST, to, page++, PAGE_SIZE);
            Map<UUID, ActivitySegmentStats> stats = segmentRepository.summarizeActivities(
                    result.items().stream().map(ActivityCoreView::getId).toList());
            result.items().stream()
                    .filter(item -> item.getStartedAt() != null)
                    .filter(item -> stats.containsKey(item.getId()) && stats.get(item.getId()).segmentCount() > 0)
                    .forEach(rides::add);
        } while (page < result.totalPages());
        rides.sort(Comparator.comparing(ActivityCoreView::getStartedAt));
        return rides;
    }

    /** Local dates of all activities of any sport (for rest-day diagnostics). */
    public List<LocalDate> activityDates() {
        return dates(false);
    }

    /** Days with a cycling ride, trainer and virtual rides included. */
    public java.util.Set<LocalDate> cyclingDates() {
        return new java.util.HashSet<>(dates(true));
    }

    private List<LocalDate> dates(boolean cyclingOnly) {
        List<LocalDate> dates = new ArrayList<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(null, null, EARLIEST, to, page++, PAGE_SIZE);
            result.items().stream().filter(item -> item.getStartedAt() != null)
                    .filter(item -> !cyclingOnly || item.isCycling())
                    .map(item -> item.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                    .forEach(dates::add);
        } while (page < result.totalPages());
        return dates;
    }

    private HourlyWeather fetchWeather(Activity activity, List<SegmentEffort> efforts, Map<Long, Segment> segments) {
        double[] start = startCoordinates(activity, efforts, segments);
        if (start == null) {
            return null;
        }
        LocalDate from = activity.getStartedAt().withOffsetSameInstant(ZoneOffset.UTC).toLocalDate();
        int durationSec = activity.getElapsedTimeSec() != null ? activity.getElapsedTimeSec() : 0;
        LocalDate to = activity.getStartedAt().plusSeconds(durationSec).withOffsetSameInstant(ZoneOffset.UTC).toLocalDate();
        return historicalWeather.fetchHourly(start[0], start[1], from, to)
                .map(weather -> {
                    weatherRepository.save(activity.getId(), start[0], start[1], weather, historicalWeather.source());
                    return weather;
                })
                .orElse(null);
    }

    /** Ride start from the GPS stream, otherwise the start of its first known segment (many rides lack GPS streams). */
    private static double[] startCoordinates(Activity activity, List<SegmentEffort> efforts, Map<Long, Segment> segments) {
        double[] lat = activity.getLatStream();
        double[] lng = activity.getLngStream();
        if (lat != null && lng != null) {
            for (int i = 0; i < Math.min(lat.length, lng.length); i++) {
                if (lat[i] != 0 && lng[i] != 0 && Double.isFinite(lat[i]) && Double.isFinite(lng[i])) {
                    return new double[] {lat[i], lng[i]};
                }
            }
        }
        return efforts.stream()
                .map(effort -> segments.get(effort.getSegmentId()))
                .filter(segment -> segment != null && segment.getStartLatitude() != null
                        && segment.getStartLongitude() != null)
                .findFirst()
                .map(segment -> new double[] {segment.getStartLatitude(), segment.getStartLongitude()})
                .orElse(null);
    }
}
