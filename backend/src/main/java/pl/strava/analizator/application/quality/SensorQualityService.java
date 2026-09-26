package pl.strava.analizator.application.quality;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.WeightRecord;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.SensorQualityRepository;
import pl.strava.analizator.domain.port.WeightRepository;
import pl.strava.analizator.domain.quality.ActivityCalibration;
import pl.strava.analizator.domain.quality.CalibrationDriftDetector;
import pl.strava.analizator.domain.quality.CalibrationVerdict;
import pl.strava.analizator.domain.quality.MovingMask;
import pl.strava.analizator.domain.quality.PeriodStatus;
import pl.strava.analizator.domain.quality.PowerCalibration;
import pl.strava.analizator.domain.quality.PowerCalibrationCheck;
import pl.strava.analizator.domain.quality.RideCalibration;
import pl.strava.analizator.domain.quality.SensorPeriod;
import pl.strava.analizator.domain.quality.SensorTrust;
import pl.strava.analizator.domain.quality.SensorTrustResolver;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamAnomalyDetector;
import pl.strava.analizator.domain.quality.StreamQuality;
import pl.strava.analizator.domain.quality.StreamVerdict;
import pl.strava.analizator.domain.quality.SuspectPeriod;

/**
 * Sensor data quality: anomaly checks of power/HR streams (moving samples only), power-meter climb
 * calibration against physics, detected failure periods proposed to the user, and the trust snapshot
 * used by every model. Assessments are stored per detector version and computed once per ride.
 */
@Service
public class SensorQualityService {

    private static final Logger log = LoggerFactory.getLogger(SensorQualityService.class);
    private static final OffsetDateTime EARLIEST = OffsetDateTime.of(2000, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);
    private static final int PAGE_SIZE = 100;
    private static final double DEFAULT_RIDER_MASS_KG = 75.0;

    private final ActivityReadRepository activityReadRepository;
    private final ActivityRepository activityRepository;
    private final SensorQualityRepository repository;
    private final WeightRepository weightRepository;
    private final AthleteProfileRepository profileRepository;
    private final Clock clock;
    private final double bikeMassKg;
    private final StreamAnomalyDetector detector = new StreamAnomalyDetector();
    private final PowerCalibrationCheck calibrationCheck = new PowerCalibrationCheck();

    public SensorQualityService(ActivityReadRepository activityReadRepository, ActivityRepository activityRepository,
                                SensorQualityRepository repository, WeightRepository weightRepository,
                                AthleteProfileRepository profileRepository, Clock clock,
                                @Value("${quality.bike-mass-kg:9}") double bikeMassKg) {
        this.activityReadRepository = activityReadRepository;
        this.activityRepository = activityRepository;
        this.repository = repository;
        this.weightRepository = weightRepository;
        this.profileRepository = profileRepository;
        this.clock = clock;
        this.bikeMassKg = bikeMassKg;
    }

    /** Assesses every ride not yet checked with the current detector version; returns how many were assessed. */
    public int assessPending() {
        SensorTrustResolver resolver = new SensorTrustResolver(repository.findPeriods());
        Set<UUID> assessed = repository.findAssessedActivityIds(StreamAnomalyDetector.VERSION);
        AthleteProfile profile = profileRepository.findFirst().orElse(null);
        Integer maxHr = profile != null && profile.getMaxHrBpm() != null ? (int) profile.getMaxHrBpm() : null;
        List<WeightRecord> weights = weightRepository.findAllOrderByDate();
        int count = 0;
        for (UUID id : activityIds()) {
            if (assessed.contains(id)) {
                continue;
            }
            Activity activity = activityRepository.findById(id).orElse(null);
            if (activity == null) {
                continue;
            }
            assess(activity, resolver, maxHr, weights, profile);
            count++;
        }
        if (count > 0) {
            log.info("Sensor quality assessed for {} activities", count);
        }
        return count;
    }

    void assess(Activity activity, SensorTrustResolver resolver, Integer maxHr, List<WeightRecord> weights,
                AthleteProfile profile) {
        LocalDate date = localDate(activity);
        MovingMask mask = MovingMask.of(activity.getTimeStream(), activity.getVelocityStream(),
                activity.getPowerStream(), activity.getCadenceStream());
        StreamAnomalyDetector active = resolver.isStrict(SensorType.POWER, date) ? detector.strict() : detector;
        StreamQuality power = active.power(activity.getTimeStream(), activity.getPowerStream(),
                activity.getCadenceStream(), mask);
        StreamQuality heartRate = detector.heartRate(activity.getTimeStream(), activity.getHeartrateStream(),
                activity.getCadenceStream(), mask, maxHr);
        repository.saveStreamQuality(activity.getId(), power, mask.movingSeconds(), mask.breakCount(), StreamAnomalyDetector.VERSION);
        repository.saveStreamQuality(activity.getId(), heartRate, mask.movingSeconds(), mask.breakCount(), StreamAnomalyDetector.VERSION);

        if (Boolean.TRUE.equals(activity.getDeviceWatts()) && power.verdict() == StreamVerdict.OK
                && !activity.isIndoor() && isCycling(activity)) {
            double mass = riderMass(date, weights, profile) + bikeMassKg;
            PowerCalibration calibration = calibrationCheck.check(activity.getTimeStream(), activity.getDistanceStream(),
                    activity.getAltitudeStream(), activity.getVelocityStream(), activity.getPowerStream(), mass, mask);
            repository.saveCalibration(activity.getId(), date, calibration, mass, PowerCalibrationCheck.VERSION);
        }
    }

    /** Re-runs the drift detector over all calibrations and replaces pending proposals. */
    public List<SensorPeriod> refreshProposals() {
        List<RideCalibration> rides = repository.findCalibrations().stream()
                .filter(calibration -> calibration.ratio() != null && calibration.verdict() != CalibrationVerdict.UNKNOWN)
                .map(calibration -> new RideCalibration(calibration.date(), calibration.ratio()))
                .toList();
        List<SensorPeriod> rejected = repository.findPeriods().stream()
                .filter(period -> period.status() == PeriodStatus.REJECTED).toList();
        List<SensorPeriod> proposals = new ArrayList<>();
        for (SuspectPeriod suspect : new CalibrationDriftDetector().proposePeriods(rides)) {
            boolean alreadyRejected = rejected.stream().anyMatch(period -> period.sensor() == SensorType.POWER
                    && period.from().equals(suspect.from()) && suspect.to().equals(period.to()));
            if (!alreadyRejected) {
                proposals.add(new SensorPeriod(null, SensorType.POWER, suspect.from(), suspect.to(), SensorTrust.UNTRUSTED,
                        false, PeriodStatus.PROPOSED, "DETECTED", String.format(Locale.ROOT,
                        "median ratio %.2f over %d rides", suspect.medianRatio(), suspect.rides())));
            }
        }
        repository.replaceProposals(SensorType.POWER, proposals);
        return proposals;
    }

    public SensorTrustSnapshot snapshot() {
        Map<UUID, ActivityCalibration> calibrations = repository.findCalibrations().stream()
                .collect(Collectors.toMap(ActivityCalibration::activityId, Function.identity(), (left, right) -> right));
        return new SensorTrustSnapshot(new SensorTrustResolver(repository.findPeriods()),
                repository.findOverrides(SensorType.POWER), repository.findOverrides(SensorType.HR),
                repository.findStreamQuality(SensorType.POWER), repository.findStreamQuality(SensorType.HR), calibrations);
    }

    private List<UUID> activityIds() {
        List<ActivityCoreView> all = new ArrayList<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(null, null, EARLIEST, to, page++, PAGE_SIZE);
            all.addAll(result.items());
        } while (page < result.totalPages());
        return all.stream().filter(item -> item.getStartedAt() != null)
                .sorted(Comparator.comparing(ActivityCoreView::getStartedAt))
                .map(ActivityCoreView::getId).toList();
    }

    private LocalDate localDate(Activity activity) {
        return activity.getStartedAt() != null
                ? activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()
                : LocalDate.now(clock);
    }

    /** Weight on the ride date: latest record on or before it, else the earliest record, profile, or a default. */
    static double riderMass(LocalDate date, List<WeightRecord> weights, AthleteProfile profile) {
        WeightRecord before = null;
        for (WeightRecord record : weights) {
            if (record.getRecordedDate() != null && !record.getRecordedDate().isAfter(date) && record.getWeightKg() != null) {
                before = record;
            }
        }
        if (before != null) {
            return before.getWeightKg().doubleValue();
        }
        if (!weights.isEmpty() && weights.get(0).getWeightKg() != null) {
            return weights.get(0).getWeightKg().doubleValue();
        }
        return profile != null && profile.getWeightKg() != null ? profile.getWeightKg().doubleValue() : DEFAULT_RIDER_MASS_KG;
    }

    private static boolean isCycling(Activity activity) {
        return "cycling".equals(activity.getSportType());
    }
}
