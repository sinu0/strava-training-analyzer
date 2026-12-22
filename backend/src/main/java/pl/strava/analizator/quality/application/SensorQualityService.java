package pl.strava.analizator.quality.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.weight.domain.WeightRecord;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.quality.domain.port.SensorQualityRepository;
import pl.strava.analizator.weight.domain.port.WeightRepository;
import pl.strava.analizator.quality.domain.ActivityCalibration;
import pl.strava.analizator.quality.domain.CalibrationDriftDetector;
import pl.strava.analizator.quality.domain.CalibrationVerdict;
import pl.strava.analizator.quality.domain.MovingMask;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.PowerCalibration;
import pl.strava.analizator.quality.domain.PowerCalibrationCheck;
import pl.strava.analizator.quality.domain.RideCalibration;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorTrustResolver;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamAnomalyDetector;
import pl.strava.analizator.quality.domain.StreamQuality;
import pl.strava.analizator.quality.domain.StreamVerdict;
import pl.strava.analizator.quality.domain.SuspectPeriod;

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
    static final int MIN_REFERENCE_RIDES = 10;
    /** Stored with each assessment; a new detector or calibration version triggers a reassessment. */
    static final String ASSESSMENT_VERSION = StreamAnomalyDetector.VERSION + "/" + PowerCalibrationCheck.VERSION;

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

    /**
     * Nightly catch-up before the training-state refresh (00:10): rides changed since their check wait otherwise for
     * the next import with new rides, which in a winter without rides is months.
     */
    @Scheduled(cron = "0 7 0 * * *", zone = "${app.timezone}")
    public void nightlyAssessment() {
        try {
            refresh();
        } catch (RuntimeException exception) {
            log.warn("Nightly sensor assessment failed: {}", exception.getMessage());
        }
    }

    /**
     * Brings verdicts and proposals up to date. The second pass checks the rides whose detector the new proposals
     * changed: a proposed failure period is checked strictly, a withdrawn one no longer is.
     */
    public void refresh() {
        assessPending();
        refreshProposals();
        assessPending();
    }

    /** In the background after a reliability period changed: an open period can cover hundreds of rides. */
    @Async
    public void reassessAfterPeriodChange() {
        try {
            assessPending();
        } catch (RuntimeException exception) {
            log.warn("Sensor quality not reassessed after a period change: {}", exception.getMessage());
        }
    }

    /**
     * Assesses every ride not yet checked with the current detector version, or checked with the other strictness
     * than its day needs now; returns how many were assessed.
     */
    public int assessPending() {
        SensorTrustResolver resolver = new SensorTrustResolver(repository.findPeriods());
        Map<UUID, Boolean> assessed = repository.findAssessedStrictness(ASSESSMENT_VERSION);
        AthleteProfile profile = profileRepository.findFirst().orElse(null);
        Integer maxHr = profile != null && profile.getMaxHrBpm() != null ? (int) profile.getMaxHrBpm() : null;
        List<WeightRecord> weights = weightRepository.findAllOrderByDate();
        int count = 0;
        for (ActivityCoreView ride : rides()) {
            boolean strict = resolver.isStrict(SensorType.POWER, localDate(ride.getStartedAt()));
            if (Objects.equals(assessed.get(ride.getId()), strict)) {
                continue;
            }
            Activity activity = activityRepository.findById(ride.getId()).orElse(null);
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

    /**
     * Checks one ride again, for when its streams were rewritten: verdicts are keyed only by detector version, so a
     * ride imported while its streams failed stayed MISSING (untrusted power and heart rate) after a repair.
     */
    public void reassess(Activity activity) {
        AthleteProfile profile = profileRepository.findFirst().orElse(null);
        Integer maxHr = profile != null && profile.getMaxHrBpm() != null ? (int) profile.getMaxHrBpm() : null;
        assess(activity, resolver(), maxHr, weightRepository.findAllOrderByDate(), profile);
    }

    void assess(Activity activity, SensorTrustResolver resolver, Integer maxHr, List<WeightRecord> weights,
                AthleteProfile profile) {
        LocalDate date = localDate(activity.getStartedAt());
        boolean strict = resolver.isStrict(SensorType.POWER, date);
        MovingMask mask = MovingMask.of(activity.getTimeStream(), activity.getVelocityStream(),
                activity.getPowerStream(), activity.getCadenceStream());
        StreamAnomalyDetector active = strict ? detector.strict() : detector;
        StreamQuality power = active.power(activity.getTimeStream(), activity.getPowerStream(),
                activity.getCadenceStream(), mask);
        StreamQuality heartRate = detector.heartRate(activity.getTimeStream(), activity.getHeartrateStream(),
                activity.getCadenceStream(), mask, maxHr);
        repository.saveStreamQuality(activity.getId(), power, mask.movingSeconds(), mask.breakCount(), ASSESSMENT_VERSION, strict);
        repository.saveStreamQuality(activity.getId(), heartRate, mask.movingSeconds(), mask.breakCount(), ASSESSMENT_VERSION, false);

        if (Boolean.TRUE.equals(activity.getDeviceWatts()) && power.verdict() == StreamVerdict.OK
                && activity.isOutdoorCycling()) {
            double mass = riderMass(date, weights, profile) + bikeMassKg;
            PowerCalibration calibration = calibrationCheck.check(activity.getTimeStream(), activity.getDistanceStream(),
                    activity.getAltitudeStream(), activity.getVelocityStream(), activity.getPowerStream(), mass, mask);
            repository.saveCalibration(activity.getId(), date, calibration, mass, PowerCalibrationCheck.VERSION);
        }
    }

    /** Anomaly check of a ride's power and heart-rate streams (strict inside strict/proposed periods). */
    public StreamQuality[] check(Activity activity, MovingMask mask, SensorTrustResolver resolver, Integer maxHr) {
        LocalDate date = localDate(activity.getStartedAt());
        StreamAnomalyDetector active = resolver.isStrict(SensorType.POWER, date) ? detector.strict() : detector;
        return new StreamQuality[] {
                active.power(activity.getTimeStream(), activity.getPowerStream(), activity.getCadenceStream(), mask),
                detector.heartRate(activity.getTimeStream(), activity.getHeartrateStream(), activity.getCadenceStream(),
                        mask, maxHr)};
    }

    public SensorTrustResolver resolver() {
        return new SensorTrustResolver(repository.findPeriods());
    }

    /** Re-runs the drift detector over all (normalised) calibrations and replaces pending proposals. */
    public List<SensorPeriod> refreshProposals() {
        List<SensorPeriod> periods = repository.findPeriods();
        List<ActivityCalibration> calibrations = repository.findCalibrations();
        double reference = referenceRatio(calibrations, periods);
        List<RideCalibration> rides = calibrations.stream()
                .filter(calibration -> calibration.ratio() != null && calibration.verdict() != CalibrationVerdict.UNKNOWN)
                .map(calibration -> new RideCalibration(calibration.date(), calibration.ratio() / reference))
                .toList();
        // the user has decided on these days: a rejected proposal, or a failure window already confirmed. Matching only
        // the exact dates of a rejected one let it come back as soon as a new ride moved a boundary by a day, and a
        // confirmed one was proposed again on every run. A wide "suspect" period settles nothing: a failure inside it is worse
        List<SensorPeriod> decided = periods.stream().filter(period -> period.sensor() == SensorType.POWER
                && (period.status() == PeriodStatus.REJECTED
                || (period.status() == PeriodStatus.ACTIVE && period.trust() == SensorTrust.UNTRUSTED))).toList();
        List<SensorPeriod> proposals = new ArrayList<>();
        for (SuspectPeriod suspect : new CalibrationDriftDetector().proposePeriods(rides)) {
            boolean alreadyDecided = decided.stream().anyMatch(period -> period.overlaps(suspect.from(), suspect.to()));
            if (!alreadyDecided) {
                proposals.add(new SensorPeriod(null, SensorType.POWER, suspect.from(), suspect.to(), SensorTrust.UNTRUSTED,
                        false, PeriodStatus.PROPOSED, "DETECTED", String.format(Locale.ROOT,
                        "median ratio %.2f over %d rides", suspect.medianRatio(), suspect.rides())));
            }
        }
        repository.replaceProposals(SensorType.POWER, proposals);
        return proposals;
    }

    public SensorTrustSnapshot snapshot() {
        List<SensorPeriod> periods = repository.findPeriods();
        List<ActivityCalibration> stored = repository.findCalibrations();
        double reference = referenceRatio(stored, periods);
        Map<UUID, ActivityCalibration> calibrations = stored.stream()
                .map(calibration -> normalised(calibration, reference))
                .collect(Collectors.toMap(ActivityCalibration::activityId, Function.identity(), (left, right) -> right));
        return new SensorTrustSnapshot(new SensorTrustResolver(periods),
                repository.findOverrides(SensorType.POWER), repository.findOverrides(SensorType.HR),
                repository.findStreamQuality(SensorType.POWER), repository.findStreamQuality(SensorType.HR), calibrations);
    }

    /**
     * Median ratio of rides inside a confirmed TRUSTED power period: absorbs the physics model's
     * systematic error (assumed mass, CdA, rolling resistance). 1.0 when there are too few such rides.
     */
    static double referenceRatio(List<ActivityCalibration> calibrations, List<SensorPeriod> periods) {
        List<Double> trusted = calibrations.stream()
                .filter(calibration -> calibration.ratio() != null)
                .filter(calibration -> periods.stream().anyMatch(period -> period.status() == PeriodStatus.ACTIVE
                        && period.trust() == SensorTrust.TRUSTED && period.covers(SensorType.POWER, calibration.date())))
                // a confirmed failure window inside an open trusted period would bias the reference
                .filter(calibration -> periods.stream().noneMatch(period -> period.status() == PeriodStatus.ACTIVE
                        && period.trust() != SensorTrust.TRUSTED && period.covers(SensorType.POWER, calibration.date())))
                .map(ActivityCalibration::ratio).sorted().toList();
        if (trusted.size() < MIN_REFERENCE_RIDES) {
            return 1.0;
        }
        int middle = trusted.size() / 2;
        return trusted.size() % 2 == 1 ? trusted.get(middle) : (trusted.get(middle - 1) + trusted.get(middle)) / 2.0;
    }

    /** Per-ride verdict on the normalised ratio with the wider single-ride band. */
    private static ActivityCalibration normalised(ActivityCalibration calibration, double reference) {
        if (calibration.ratio() == null) {
            return calibration;
        }
        double ratio = calibration.ratio() / reference;
        CalibrationVerdict verdict = Math.abs(ratio - 1) > PowerCalibrationCheck.RIDE_BAND
                ? CalibrationVerdict.OUT_OF_BAND : CalibrationVerdict.OK;
        return new ActivityCalibration(calibration.activityId(), calibration.date(), ratio, calibration.windows(), verdict,
                calibration.systemMassKg());
    }

    private List<ActivityCoreView> rides() {
        List<ActivityCoreView> all = new ArrayList<>();
        OffsetDateTime to = OffsetDateTime.now(clock).plusDays(1);
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(null, null, EARLIEST, to, page++, PAGE_SIZE);
            all.addAll(result.items());
        } while (page < result.totalPages());
        return all.stream().filter(item -> item.getStartedAt() != null)
                .sorted(Comparator.comparing(ActivityCoreView::getStartedAt)).toList();
    }

    private LocalDate localDate(OffsetDateTime startedAt) {
        return startedAt != null ? startedAt.atZoneSameInstant(clock.getZone()).toLocalDate() : LocalDate.now(clock);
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
}
