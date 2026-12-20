package pl.strava.analizator.application;

import pl.strava.analizator.domain.state.ReadinessScore;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.domain.metrics.DailyTrainingLoad;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.domain.metrics.calculator.TrainingMonotonyCalculator;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.vo.BestEfforts;

@Slf4j
@Service
@RequiredArgsConstructor
public class DailyMetricsService {

    /** After an unknown day the chain restarts from zero; 2×τ(CTL) lets the unknown seed fade below ~14 %. */
    private static final int PMC_WARMUP_DAYS = 84;

    private final java.time.Clock clock;

    private static final String TSS_METRIC = MetricNames.TSS;
    private static final String HR_TSS_METRIC = MetricNames.HR_TSS;
    private static final String EF_METRIC = "efficiency_factor";
    private static final String NP_METRIC = "normalized_power";
    /** Everything recalculateAll derives; FTP history and session-RPE load are kept. */
    private static final List<String> DERIVED_DAILY_METRICS = List.of(
            "daily_tss", "ctl", "atl", "tsb", "readiness",
            "training_monotony", "training_strain", "training_monotony_warning",
            "training_load_coverage", "training_load_provenance", EF_METRIC, NP_METRIC);
    // Correction factors for estimating FTP from TRAINING-RIDE best efforts.
    // These differ from the Coggan 20-min TEST protocol (0.95) because training-ride
    // segments lack the pre-depletion warm-up and are not all-out maximal test efforts.
    // Sources: Frontiers in Physiology 2020 (CP vs FTP study), Coggan Power Profiling.
    private static final double FACTOR_FROM_20MIN = 0.87; // ~87% of best training 20-min window
    private static final double FACTOR_FROM_30MIN = 0.91; // ~91% of best training 30-min effort
    private static final double FACTOR_FROM_60MIN = 1.00; // 60-min best IS FTP by definition

    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository activityMetricRepository;
    private final AthleteProfileRepository athleteProfileRepository;
    private final DailyMetricRepository dailyMetricRepository;
    private final CtlAtlTsbCalculator ctlAtlTsbCalculator;
    private final TrainingMonotonyCalculator trainingMonotonyCalculator;

    /**
     * Daily rollup at 00:30 UTC — extends CTL/ATL/TSB to today even without a manual sync.
     * Ensures the PMC chart always has today's data point.
     */
    @Scheduled(cron = "0 5 0 * * *", zone = "${app.timezone}")
    public void scheduledDailyRollup() {
        log.info("Running scheduled daily metrics rollup");
        try {
            recalculateAll();
        } catch (Exception e) {
            log.warn("Scheduled daily rollup failed: {}", e.getMessage());
        }
    }

    /**
     * Full rebuild: derived rows are deleted first, so a day that is no longer computed (e.g. became
     * incomplete) does not keep a stale CTL/TSB. Synchronized: the nightly rollup, a sync and a
     * recalculation job can overlap. Deliberately NOT one transaction: inside it Hibernate would treat
     * all loaded rides as managed and flush them (streams included) before every query, holding row
     * locks for minutes; the price is a few seconds in which the derived rows are being rewritten.
     */
    public synchronized void recalculateAll() {
        List<ActivityCoreView> activities = activityReadRepository.findCoresBetween(
                OffsetDateTime.now(clock).minusYears(20),
                OffsetDateTime.now(clock).plusDays(1));
        if (activities.isEmpty()) {
            return;
        }

        AthleteProfile profile = athleteProfileRepository.findFirst().orElse(null);
        dailyMetricRepository.deleteByNames(DERIVED_DAILY_METRICS);

        // Always estimate FTP from activity power curves so the history reflects real progression.
        double estimatedFtp = estimateFtpFromPowerCurves(activities);

        // Effective FTP for TSS calculation: take the better of the two.
        // Profile FTP (if formally tested) acts as a floor — never go below it.
        double profileFtpValue = (profile != null && profile.hasFtp()) ? profile.getFtpWatts() : 0;
        double effectiveFtp = Math.max(estimatedFtp, profileFtpValue);

        DailyLoadBuild loadBuild = buildDailyLoads(activities, effectiveFtp);
        saveDailyLoadQuality(loadBuild);
        saveDailyTss(loadBuild.dailyLoads());
        for (PmcSegment segment : loadBuild.pmcSegments()) {
            if (!segment.loads().isEmpty()) {
                savePmc(segment.loads(), segment.publishFrom());
                saveTrainingMonotony(segment.loads(), profile);
            }
        }
        // Write today's effective FTP; full history is backfilled once by backfillFtpHistory()
        saveFtp(effectiveFtp);
        saveDailyActivityMetrics(activities);
    }

    /**
     * Rebuild FTP history from scratch using all activities. Called once (or on demand)
     * to populate the full historical FTP trend. Normal syncs just update today's value.
     */
    public void rebuildFtpHistory() {
        List<ActivityCoreView> all = activityReadRepository.findCoresBetween(
                OffsetDateTime.now(clock).minusYears(20),
                OffsetDateTime.now(clock).plusDays(1));
        if (all.isEmpty()) return;
        AthleteProfile profile = athleteProfileRepository.findFirst().orElse(null);
        double floor = (profile != null && profile.hasFtp()) ? profile.getFtpWatts() : 0;
        log.info("Rebuilding FTP history from {} activities", all.size());
        backfillFtpHistory(all, floor);
        log.info("FTP history rebuild complete");
    }

    /**
     * Aggregate per-activity numeric metrics (EF, NP) into daily values (average per day).
     */
    private void saveDailyActivityMetrics(List<ActivityCoreView> activities) {
        Map<LocalDate, List<BigDecimal>> efByDate = new TreeMap<>();
        Map<LocalDate, List<BigDecimal>> npByDate = new TreeMap<>();
        List<UUID> activityIds = activities.stream().map(ActivityCoreView::getId).filter(java.util.Objects::nonNull).toList();
        Map<UUID, BigDecimal> efValues = activityMetricRepository.findNumericValues(activityIds, EF_METRIC);
        Map<UUID, BigDecimal> npValues = activityMetricRepository.findNumericValues(activityIds, NP_METRIC);

        for (ActivityCoreView activity : activities) {
            if (activity.getStartedAt() == null || !Boolean.TRUE.equals(activity.getDeviceWatts())) continue;
            LocalDate date = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();

            BigDecimal ef = efValues.get(activity.getId());
            if (ef != null) efByDate.computeIfAbsent(date, ignored -> new ArrayList<>()).add(ef);
            BigDecimal np = npValues.get(activity.getId());
            if (np != null) npByDate.computeIfAbsent(date, ignored -> new ArrayList<>()).add(np);
        }

        efByDate.forEach((date, values) -> {
            BigDecimal avg = values.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                    .divide(BigDecimal.valueOf(values.size()), 4, RoundingMode.HALF_UP);
            dailyMetricRepository.save(date, MetricResult.numeric(EF_METRIC, avg));
        });

        npByDate.forEach((date, values) -> {
            BigDecimal avg = values.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                    .divide(BigDecimal.valueOf(values.size()), 2, RoundingMode.HALF_UP);
            dailyMetricRepository.save(date, MetricResult.numeric(NP_METRIC, avg));
        });
    }

    private DailyLoadBuild buildDailyLoads(List<ActivityCoreView> activities, double effectiveFtp) {
        Map<LocalDate, BigDecimal> byDate = new TreeMap<>();
        Map<LocalDate, Integer> activityCountByDate = new TreeMap<>();
        Map<LocalDate, Integer> knownCountByDate = new TreeMap<>();
        Map<LocalDate, Map<String, Integer>> sourcesByDate = new TreeMap<>();
        List<UUID> activityIds = activities.stream().map(ActivityCoreView::getId).filter(java.util.Objects::nonNull).toList();
        Map<UUID, BigDecimal> powerTss = activityMetricRepository.findNumericValues(activityIds, TSS_METRIC);
        Map<UUID, BigDecimal> heartRateTss = activityMetricRepository.findNumericValues(activityIds, HR_TSS_METRIC);
        Map<UUID, BigDecimal> normalizedPower = activityMetricRepository.findNumericValues(activityIds, NP_METRIC);

        for (ActivityCoreView activity : activities) {
            if (activity.getStartedAt() == null) {
                continue;
            }
            LocalDate date = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
            activityCountByDate.merge(date, 1, Integer::sum);
            BigDecimal tss = Boolean.TRUE.equals(activity.getDeviceWatts()) ? powerTss.get(activity.getId()) : null;
            String source = tss != null ? "POWER_TSS" : null;
            if (tss == null) {
                tss = heartRateTss.get(activity.getId());
                if (tss != null) source = "HR_TSS";
            }

            // An undated current FTP must never be applied retrospectively.
            if (tss == null && effectiveFtp > 0 && date.equals(LocalDate.now(clock))
                    && Boolean.TRUE.equals(activity.getDeviceWatts())) {
                tss = estimateTssFromNp(activity, effectiveFtp, normalizedPower.get(activity.getId()));
                if (tss != null) source = "NP_ESTIMATE";
            }

            if (tss != null) {
                byDate.merge(date, tss, BigDecimal::add);
                knownCountByDate.merge(date, 1, Integer::sum);
            }
            sourcesByDate.computeIfAbsent(date, ignored -> new LinkedHashMap<>())
                    .merge(source != null ? source : "UNKNOWN", 1, Integer::sum);
        }

        if (activityCountByDate.isEmpty()) {
            return new DailyLoadBuild(List.of(), List.of(), Map.of(), Map.of());
        }

        LocalDate start = activityCountByDate.keySet().iterator().next();
        LocalDate end = LocalDate.now(clock);
        List<DailyTrainingLoad> dailyLoads = new ArrayList<>();
        // the first ride starts the chain from a true zero; after an unknown day it restarts from an unknown seed
        List<PmcSegment> pmcSegments = new ArrayList<>();
        PmcSegment segment = new PmcSegment(new ArrayList<>(), start);
        pmcSegments.add(segment);
        for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
            int activityCount = activityCountByDate.getOrDefault(date, 0);
            boolean dayComplete = knownCountByDate.getOrDefault(date, 0) == activityCount;
            if (!dayComplete) {
                segment = new PmcSegment(new ArrayList<>(), date.plusDays(1 + PMC_WARMUP_DAYS));
                pmcSegments.add(segment);
                continue;
            }
            DailyTrainingLoad load = DailyTrainingLoad.builder()
                    .date(date)
                    .tss(byDate.getOrDefault(date, BigDecimal.ZERO))
                    .build();
            dailyLoads.add(load);
            segment.loads().add(load);
        }
        Map<LocalDate, BigDecimal> coverageByDate = new TreeMap<>();
        activityCountByDate.forEach((date, total) -> coverageByDate.put(date,
                BigDecimal.valueOf(knownCountByDate.getOrDefault(date, 0))
                        .divide(BigDecimal.valueOf(total), 4, RoundingMode.HALF_UP)));
        return new DailyLoadBuild(dailyLoads, pmcSegments, coverageByDate, sourcesByDate);
    }

    /**
     * Estimate TSS from NP: TSS = (duration × NP × IF) / (FTP × 3600) × 100
     * where IF = NP / FTP
     */
    private BigDecimal estimateTssFromNp(ActivityCoreView activity, double ftp, BigDecimal normalizedPower) {
        if (normalizedPower == null || activity.getMovingTimeSec() == null) {
            return null;
        }
        double np = normalizedPower.doubleValue();
        double intensityFactor = np / ftp;
        double tss = (activity.getMovingTimeSec() * np * intensityFactor) / (ftp * 3600.0) * 100.0;
        return BigDecimal.valueOf(tss).setScale(2, RoundingMode.HALF_UP);
    }

    private void saveDailyLoadQuality(DailyLoadBuild build) {
        build.coverageByDate().forEach((date, coverage) -> {
            dailyMetricRepository.save(date, MetricResult.numeric("training_load_coverage", coverage)
                    .withProvenance("load-coverage-v1", "activity-load-sources", date));
            Map<String, Object> provenance = new LinkedHashMap<>();
            provenance.putAll(build.sourcesByDate().getOrDefault(date, Map.of()));
            dailyMetricRepository.save(date, MetricResult.json("training_load_provenance", provenance)
                    .withProvenance("load-coverage-v1", "activity-load-sources", date));
        });
    }

    private record DailyLoadBuild(
            List<DailyTrainingLoad> dailyLoads,
            List<PmcSegment> pmcSegments,
            Map<LocalDate, BigDecimal> coverageByDate,
            Map<LocalDate, Map<String, Integer>> sourcesByDate) {
    }

    /** Unbroken run of complete days; CTL/ATL/TSB published from the chain start or the end of the warm-up after an unknown day. */
    private record PmcSegment(List<DailyTrainingLoad> loads, LocalDate publishFrom) {
    }

    /**
     * Estimate FTP from the best power-curve efforts stored across all activities.
     * Profile FTP is NOT used here — the estimate always reflects actual training progression.
     * Profile FTP acts as a floor in {@link #recalculateAll()}.
     *
     * <p>Algorithm (median of available estimates):
     * <ol>
     *   <li>Best 60-min average × 1.00 (60-min effort IS FTP by definition)</li>
     *   <li>Best 30-min average × 0.91 (conservative factor for training rides)</li>
     *   <li>Best 20-min average × 0.87 (vs 0.95 for a dedicated test)</li>
     *   <li>2-parameter Critical Power model across 5/10/20/30-min durations</li>
     * </ol>
     */
    private double estimateFtpFromPowerCurves(List<ActivityCoreView> activities) {
        FtpEvidence best = new FtpEvidence();
        List<ActivityCoreView> measured = activities.stream()
                .filter(a -> Boolean.TRUE.equals(a.getDeviceWatts())).toList();
        activityMetricRepository.findPowerCurves(measured.stream().map(ActivityCoreView::getId).toList())
                .values().forEach(best::add);

        List<Double> estimates = best.estimates();
        if (estimates.isEmpty()) return 0;

        double estimatedFtp = median(estimates);
        log.info("Estimated FTP: {}W (estimates={}, 20-min best: {}W, 30-min best: {}W, 60-min best: {}W)",
                Math.round(estimatedFtp),
                estimates.stream().map(e -> String.format("%.0f", e)).collect(Collectors.joining(",")),
                Math.round(best.best20min), Math.round(best.best30min), Math.round(best.best60min));
        return estimatedFtp;
    }

    /** Running best efforts across activities; the basis of every FTP estimate. */
    private final class FtpEvidence {
        double best5min, best10min, best20min, best30min, best60min;

        void add(BestEfforts curve) {
            best5min  = Math.max(best5min,  power(curve, 300));
            best10min = Math.max(best10min, power(curve, 600));
            best20min = Math.max(best20min, power(curve, 1200));
            best30min = Math.max(best30min, power(curve, 1800));
            best60min = Math.max(best60min, power(curve, 3600));
        }

        private double power(BestEfforts curve, int durationSeconds) {
            Double watts = curve.getEffort(durationSeconds);
            return watts != null && watts > 0 ? watts : 0;
        }

        /** Longer durations are more reliable — added first; CP model is the 2-parameter regression. */
        List<Double> estimates() {
            List<Double> estimates = new ArrayList<>();
            if (best60min > 0) estimates.add(best60min * FACTOR_FROM_60MIN);
            if (best30min > 0) estimates.add(best30min * FACTOR_FROM_30MIN);
            if (best20min > 0) estimates.add(best20min * FACTOR_FROM_20MIN);
            double cp = estimateViaCriticalPower(best5min, best10min, best20min, best30min);
            if (cp > 0) estimates.add(cp);
            return estimates;
        }
    }

    /**
     * 2-parameter Critical Power model: P(t) = W'/t + CP
     * Linear form: E(t) = P(t) × t = CP × t + W'
     * Fit via ordinary least-squares regression on (t, E) pairs.
     * CP (slope) is the asymptote of the power-duration curve ≈ FTP.
     *
     * Uses efforts in the 5–30 min range where the hyperbolic model is most accurate.
     */
    private double estimateViaCriticalPower(double best5min, double best10min,
                                            double best20min, double best30min) {
        List<double[]> points = new ArrayList<>();
        if (best5min  > 0) points.add(new double[]{300,  best5min  * 300});
        if (best10min > 0) points.add(new double[]{600,  best10min * 600});
        if (best20min > 0) points.add(new double[]{1200, best20min * 1200});
        if (best30min > 0) points.add(new double[]{1800, best30min * 1800});

        if (points.size() < 2) return 0;

        double n     = points.size();
        double sumT  = 0, sumE  = 0, sumT2 = 0, sumTE = 0;
        for (double[] p : points) {
            sumT  += p[0];
            sumE  += p[1];
            sumT2 += p[0] * p[0];
            sumTE += p[0] * p[1];
        }

        double denom = n * sumT2 - sumT * sumT;
        if (Math.abs(denom) < 1e-9) return 0;

        double cp = (n * sumTE - sumT * sumE) / denom;
        return cp > 0 ? cp : 0;
    }

    /** Returns the median value of a list. Returns 0 for an empty list. */
    private double median(List<Double> values) {
        if (values.isEmpty()) return 0;
        List<Double> sorted = values.stream().sorted().collect(Collectors.toList());
        int mid = sorted.size() / 2;
        return sorted.size() % 2 == 0
                ? (sorted.get(mid - 1) + sorted.get(mid)) / 2.0
                : sorted.get(mid);
    }

    private void saveDailyTss(List<DailyTrainingLoad> loads) {
        for (DailyTrainingLoad load : loads) {
            dailyMetricRepository.save(load.getDate(), MetricResult.numeric("daily_tss", load.getTss()));
        }
    }

    private void savePmc(List<DailyTrainingLoad> loads, LocalDate publishFrom) {
        List<CtlAtlTsbCalculator.PmcDataPoint> points = ctlAtlTsbCalculator.calculate(loads, null);
        for (CtlAtlTsbCalculator.PmcDataPoint point : points) {
            if (point.getDate().isBefore(publishFrom)) {
                continue;
            }
            dailyMetricRepository.saveAll(point.getDate(), List.of(
                    MetricResult.numeric(MetricNames.CTL, point.getCtl()),
                    MetricResult.numeric(MetricNames.ATL, point.getAtl()),
                    MetricResult.numeric(MetricNames.TSB, point.getTsb()),
                    MetricResult.numeric("readiness", ReadinessScore.raw(point.getCtl(), point.getAtl(), point.getTsb()))
            ));
        }
    }

    private void saveTrainingMonotony(List<DailyTrainingLoad> loads, AthleteProfile profile) {
        for (int index = 0; index < loads.size(); index++) {
            int start = Math.max(0, index - 6);
            List<DailyTrainingLoad> window = loads.subList(start, index + 1);
            TrainingMonotonyCalculator.MonotonyStrain result = trainingMonotonyCalculator.calculate(window, profile);
            LocalDate date = loads.get(index).getDate();
            double monotony = Double.isFinite(result.getMonotony()) ? result.getMonotony() : 0.0;
            dailyMetricRepository.saveAll(date, List.of(
                    MetricResult.numeric("training_monotony", monotony),
                    MetricResult.numeric("training_strain", result.getStrain()),
                    MetricResult.numeric("training_monotony_warning", result.isWarning() ? 1 : 0)
            ));
        }
    }

    private void saveFtp(double effectiveFtp) {
        if (effectiveFtp > 0) {
            dailyMetricRepository.save(LocalDate.now(clock), MetricResult.numeric(MetricNames.FTP, effectiveFtp));
        }
    }

    /**
     * Backfill FTP history by recomputing FTP at each unique activity date.
     * For each date D, FTP is estimated from all activities on or before D.
     * This gives a meaningful trend line in the FTP chart instead of a flat line.
     */
    public void backfillFtpHistory(List<ActivityCoreView> allActivities, double currentProfileFtp) {
        // Collect unique dates (one per calendar day), sorted ascending
        List<LocalDate> activityDates = allActivities.stream()
                .filter(a -> a.getStartedAt() != null && Boolean.TRUE.equals(a.getDeviceWatts()))
                .map(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                .distinct()
                .sorted()
                .toList();

        if (activityDates.isEmpty()) return;

        // For efficiency: sort activities by date and process incrementally
        List<ActivityCoreView> sorted = allActivities.stream()
                .filter(a -> a.getStartedAt() != null && Boolean.TRUE.equals(a.getDeviceWatts()))
                .sorted(Comparator.comparing(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()))
                .toList();

        double prev = 0;
        int actIdx = 0;
        FtpEvidence best = new FtpEvidence();
        Map<UUID, BestEfforts> curves = activityMetricRepository.findPowerCurves(
                sorted.stream().map(ActivityCoreView::getId).toList());

        for (LocalDate date : activityDates) {
            // Accumulate activities up to and including this date
            while (actIdx < sorted.size()
                    && !sorted.get(actIdx).getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate().isAfter(date)) {
                ActivityCoreView a = sorted.get(actIdx++);
                BestEfforts curve = curves.get(a.getId());
                if (curve != null) best.add(curve);
            }

            List<Double> estimates = best.estimates();

            if (!estimates.isEmpty()) {
                // Historical points may only use evidence available on that date.
                // The current profile FTP has no effective date, so applying it here
                // would leak today's knowledge into the past.
                double ftp = median(estimates);
                if (ftp != prev) {
                    dailyMetricRepository.save(date, MetricResult.numeric(MetricNames.FTP, ftp));
                    prev = ftp;
                }
            }
        }
        // Always write today's value
        double currentFtp = Math.max(prev, currentProfileFtp);
        if (currentFtp > 0) {
            dailyMetricRepository.save(LocalDate.now(clock), MetricResult.numeric(MetricNames.FTP, currentFtp));
        }
    }

}
