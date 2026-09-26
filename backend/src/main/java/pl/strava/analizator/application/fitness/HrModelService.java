package pl.strava.analizator.application.fitness;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.quality.SensorQualityService;
import pl.strava.analizator.application.quality.SensorTrustSnapshot;
import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;
import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.hrmodel.HrSeries;
import pl.strava.analizator.domain.hrmodel.HrSeriesBuilder;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityWeatherRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.HrModelPort;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.quality.MovingMask;
import pl.strava.analizator.domain.quality.SensorTrust;
import pl.strava.analizator.domain.quality.SensorTrustResolver;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamQuality;

/**
 * Rebuilds the rolling heart-rate model from every ride with measured power and heart rate that the
 * sensor checks allow (indoor rides included: no wind or drafting in HR vs power). Suspect power
 * counts half; untrusted power or HR is left out.
 */
@Service
@RequiredArgsConstructor
public class HrModelService {

    private static final Logger log = LoggerFactory.getLogger(HrModelService.class);
    private static final OffsetDateTime EARLIEST = OffsetDateTime.of(2000, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);
    private static final int PAGE_SIZE = 100;
    static final Set<String> SPORTS = Set.of("cycling", "virtual_ride");

    private final ActivityReadRepository activityReadRepository;
    private final ActivityRepository activityRepository;
    private final ActivityWeatherRepository weatherRepository;
    private final AthleteProfileRepository profileRepository;
    private final SensorQualityService sensorQualityService;
    private final HrModelPort hrModelPort;
    private final HrModelRepository repository;
    private final Clock clock;
    private final HrSeriesBuilder builder = new HrSeriesBuilder();

    public HrModelResult refresh() {
        Integer maxHr = profileRepository.findFirst().map(AthleteProfile::getMaxHrBpm)
                .map(Short::intValue).orElse(null);
        SensorTrustSnapshot trust = sensorQualityService.snapshot();
        SensorTrustResolver resolver = sensorQualityService.resolver();
        List<HrSeries> series = new ArrayList<>();
        for (ActivityCoreView ride : candidates()) {
            Activity activity = activityRepository.findById(ride.getId()).orElse(null);
            if (activity == null || activity.isEBike()) {
                continue;
            }
            LocalDate date = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
            SensorTrust power = trust.trust(activity.getId(), date, SensorType.POWER);
            SensorTrust heartRate = trust.trust(activity.getId(), date, SensorType.HR);
            if (power == SensorTrust.UNTRUSTED || heartRate == SensorTrust.UNTRUSTED) {
                continue;
            }
            MovingMask mask = MovingMask.of(activity.getTimeStream(), activity.getVelocityStream(),
                    activity.getPowerStream(), activity.getCadenceStream());
            StreamQuality[] quality = sensorQualityService.check(activity, mask, resolver, maxHr);
            HrSeries built = builder.build(activity.getId(), date, activity.getTimeStream(), activity.getPowerStream(),
                    activity.getHeartrateStream(), mask, quality[0], quality[1], temperature(activity),
                    power.weight() * heartRate.weight(), activity.isIndoor());
            if (built != null) {
                series.add(built);
            }
        }
        log.info("HR model: {} rides with usable power and heart rate", series.size());
        HrModelResult result = hrModelPort.rolling(series, maxHr);
        repository.replaceAll(result.modelVersion(), result.hrMax(), result.days(), result.rides());
        return result;
    }

    private List<ActivityCoreView> candidates() {
        List<ActivityCoreView> rides = new ArrayList<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        for (String sport : SPORTS) {
            int page = 0;
            ActivityCorePage result;
            do {
                result = activityReadRepository.findSummaries(sport, null, EARLIEST, to, page++, PAGE_SIZE);
                result.items().stream()
                        .filter(item -> item.getStartedAt() != null && Boolean.TRUE.equals(item.getDeviceWatts())
                                && item.getAvgHeartrate() != null)
                        .forEach(rides::add);
            } while (page < result.totalPages());
        }
        return rides;
    }

    /** Mean hourly temperature during an outdoor ride, else Strava's average; indoor rides have none. */
    private Double temperature(Activity activity) {
        if (activity.isIndoor()) {
            return null;
        }
        Map<UUID, HourlyWeather> weather = weatherRepository.findByActivityIds(Set.of(activity.getId()));
        HourlyWeather hourly = weather.get(activity.getId());
        if (hourly != null) {
            OffsetDateTime start = activity.getStartedAt();
            OffsetDateTime end = start.plusSeconds(activity.getElapsedTimeSec() != null ? activity.getElapsedTimeSec() : 0);
            double[] temps = hourly.hours().stream()
                    .filter(hour -> hour.time() != null && !hour.time().isBefore(start.toInstant().minusSeconds(3600))
                            && !hour.time().isAfter(end.toInstant()))
                    .map(WeatherHour::temperatureC).filter(Objects::nonNull).mapToDouble(Double::doubleValue).toArray();
            if (temps.length > 0) {
                return Arrays.stream(temps).average().orElse(0);
            }
        }
        return activity.getAvgTempC() != null ? activity.getAvgTempC().doubleValue() : null;
    }
}
