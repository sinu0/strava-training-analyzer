package pl.strava.analizator.records.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.quality.application.SensorQualityService;
import pl.strava.analizator.quality.application.SensorTrustSnapshot;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.records.domain.PersonalRecord;
import pl.strava.analizator.records.domain.PersonalRecordType;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.ActivityDataQualityPolicy;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.records.domain.port.PersonalRecordRepository;
import pl.strava.analizator.domain.vo.BestEfforts;

@Service
@RequiredArgsConstructor
@Slf4j
public class PersonalRecordService {

    private final PersonalRecordRepository recordRepository;
    private final ActivityReadRepository activityReadRepository;
    private final ActivityRepository activityRepository;
    private final ActivityMetricRepository metricRepository;
    private final SensorQualityService sensorQualityService;
    private final Clock clock;

    private static final double MIN_AVG_SPEED_DISTANCE_M = 20_000;

    @Transactional
    public List<PersonalRecord> detectNewRecords() {
        List<PersonalRecord> existingRecords = recordRepository.findAll();
        Map<PersonalRecordType, Double> currentBests = existingRecords.stream()
                .collect(Collectors.toMap(
                        PersonalRecord::getRecordType,
                        PersonalRecord::getRecordValue,
                        Math::max));

        List<PersonalRecord> newRecords = detect(currentBests);
        for (PersonalRecord pr : newRecords) {
            recordRepository.save(pr);
        }

        if (!newRecords.isEmpty()) {
            log.info("Detected {} new personal records", newRecords.size());
        }

        return newRecords;
    }

    /**
     * Drops every stored record and recomputes them from rides only, oldest first, so each row keeps its
     * "set on" date and previous value. One transaction: a failure leaves the old records in place.
     */
    @Transactional
    public List<PersonalRecord> rebuildRecords() {
        List<PersonalRecord> rebuilt = detect(new java.util.HashMap<>());
        recordRepository.deleteAll();
        rebuilt.forEach(recordRepository::save);
        log.info("Rebuilt personal records: {} rows", rebuilt.size());
        return rebuilt;
    }

    private List<PersonalRecord> detect(Map<PersonalRecordType, Double> currentBests) {
        List<ActivityCoreView> activities = activityReadRepository.findAllCores();
        List<PersonalRecord> newRecords = new ArrayList<>();

        List<ActivityCoreView> bikeActivities = activities.stream()
                .filter(a -> a.getStartedAt() != null)
                .filter(ActivityCoreView::isCycling)
                .sorted(Comparator.comparing(ActivityCoreView::getStartedAt))
                .toList();

        checkPowerRecords(bikeActivities, currentBests, newRecords);
        // distance, speed and elevation only count on a real road; power, time and load are valid indoors too
        List<ActivityCoreView> outdoorActivities = bikeActivities.stream().filter(ActivityCoreView::isOutdoorCycling).toList();
        // motor assistance makes distance and speed meaningless as records; climbing stays
        List<ActivityCoreView> unassisted = outdoorActivities.stream().filter(a -> !a.isEBike()).toList();
        checkDistanceRecords(unassisted, currentBests, newRecords);
        checkElevationRecords(outdoorActivities, currentBests, newRecords);
        checkSpeedRecords(unassisted, currentBests, newRecords);
        checkDurationRecords(bikeActivities, currentBests, newRecords);
        checkWeeklyRecords(bikeActivities, currentBests, newRecords);
        checkStreakRecords(bikeActivities, currentBests, newRecords);
        checkTssRecords(bikeActivities, currentBests, newRecords);
        return newRecords;
    }

    public List<PersonalRecord> getAllRecords() {
        return recordRepository.findAll().stream()
                .sorted(Comparator.comparing(PersonalRecord::getAchievedAt).reversed())
                .toList();
    }

    private void checkPowerRecords(List<ActivityCoreView> rides, Map<PersonalRecordType, Double> bests,
                                   List<PersonalRecord> newRecords) {
        // a best is measured power only (DECISIONS "Power provenance"): Strava's estimate is no record
        List<ActivityCoreView> activities = measuredPower(rides);
        Map<UUID, BestEfforts> curves = loadPowerCurves(activities);
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.BEST_5S_POWER,
                a -> effort(curves, a, 5), "best 5s power");
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.BEST_1MIN_POWER,
                a -> effort(curves, a, 60), "best 1min power");
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.BEST_5MIN_POWER,
                a -> effort(curves, a, 300), "best 5min power");
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.BEST_20MIN_POWER,
                a -> effort(curves, a, 1200), "best 20min power");
    }

    private Map<UUID, BestEfforts> loadPowerCurves(List<ActivityCoreView> activities) {
        return metricRepository.findPowerCurves(activities.stream().map(ActivityCoreView::getId).toList());
    }

    private Double effort(Map<UUID, BestEfforts> curves, ActivityCoreView activity, int durationSeconds) {
        BestEfforts curve = curves.get(activity.getId());
        return curve != null ? curve.getEffort(durationSeconds) : null;
    }

    private void checkDistanceRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                      List<PersonalRecord> newRecords) {
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.LONGEST_RIDE,
                a -> toDouble(a.getDistanceM()) / 1000.0, "distance km");
    }

    private void checkElevationRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                       List<PersonalRecord> newRecords) {
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.MOST_ELEVATION_SINGLE,
                a -> toDouble(a.getElevationGainM()), "elevation");
    }

    private void checkSpeedRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                   List<PersonalRecord> newRecords) {
        // a short sprint's average says little: at least 20 km
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.FASTEST_AVG_SPEED,
                a -> toDouble(a.getDistanceM()) >= MIN_AVG_SPEED_DISTANCE_M ? toDouble(a.getAvgSpeedMs()) * 3.6 : null, "avg speed km/h");

        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.FASTEST_40KM,
                this::estimate40kmSpeed, "40km speed");
    }

    private void checkDurationRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                      List<PersonalRecord> newRecords) {
        checkSingleActivityRecord(activities, bests, newRecords, PersonalRecordType.LONGEST_DURATION,
                a -> a.getMovingTimeSec() != null ? a.getMovingTimeSec() / 60.0 : null, "duration min");
    }

    private void checkWeeklyRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                    List<PersonalRecord> newRecords) {
        Map<LocalDate, Double> weeklyHours = activities.stream()
                .filter(a -> a.getStartedAt() != null)
                .collect(Collectors.groupingBy(
                        a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate().with(DayOfWeek.MONDAY),
                        Collectors.summingDouble(a -> a.getMovingTimeSec() != null ? a.getMovingTimeSec() / 3600.0 : 0)
                ));

        if (!weeklyHours.isEmpty()) {
            var maxWeek = weeklyHours.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .orElse(null);

            if (maxWeek != null) {
                double current = Math.round(maxWeek.getValue() * 10.0) / 10.0; // compared as stored, or each sync re-adds it
                double previous = bests.getOrDefault(PersonalRecordType.MOST_WEEKLY_HOURS, 0.0);
                if (current > previous) {
                    newRecords.add(PersonalRecord.builder()
                            .recordType(PersonalRecordType.MOST_WEEKLY_HOURS)
                            .recordValue(Math.round(current * 10.0) / 10.0)
                            .achievedAt(maxWeek.getKey())
                            .previousValue(previous > 0 ? previous : null)
                            .improvementPercent(previous > 0 ? Math.round((current - previous) / previous * 1000.0) / 10.0 : null)
                            .build());
                }
            }
        }

        Map<LocalDate, Double> weeklyElevation = activities.stream()
                .filter(a -> a.getStartedAt() != null && a.isOutdoorCycling())
                .collect(Collectors.groupingBy(
                        a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate().with(DayOfWeek.MONDAY),
                        Collectors.summingDouble(a -> toDouble(a.getElevationGainM()))
                ));

        if (!weeklyElevation.isEmpty()) {
            var maxWeek = weeklyElevation.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .orElse(null);

            if (maxWeek != null) {
                double current = Math.round(maxWeek.getValue());
                double previous = bests.getOrDefault(PersonalRecordType.MOST_ELEVATION_WEEK, 0.0);
                if (current > previous) {
                    newRecords.add(PersonalRecord.builder()
                            .recordType(PersonalRecordType.MOST_ELEVATION_WEEK)
                            .recordValue(Math.round(current))
                            .achievedAt(maxWeek.getKey())
                            .previousValue(previous > 0 ? previous : null)
                            .improvementPercent(previous > 0 ? Math.round((current - previous) / previous * 1000.0) / 10.0 : null)
                            .build());
                }
            }
        }
    }

    private void checkStreakRecords(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                    List<PersonalRecord> newRecords) {
        Set<LocalDate> activeDays = activities.stream()
                .filter(a -> a.getStartedAt() != null)
                .map(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                .collect(Collectors.toSet());

        List<LocalDate> sorted = new ArrayList<>(activeDays);
        sorted.sort(null);

        int maxStreak = 0;
        LocalDate streakEnd = null;
        int currentStreak = sorted.isEmpty() ? 0 : 1;
        for (int i = 1; i < sorted.size(); i++) {
            if (sorted.get(i).equals(sorted.get(i - 1).plusDays(1))) {
                currentStreak++;
            } else {
                if (currentStreak > maxStreak) { maxStreak = currentStreak; streakEnd = sorted.get(i - 1); }
                currentStreak = 1;
            }
        }
        if (currentStreak > maxStreak) { maxStreak = currentStreak; streakEnd = sorted.get(sorted.size() - 1); }

        if (maxStreak > 0) {
            double previous = bests.getOrDefault(PersonalRecordType.LONGEST_STREAK_DAYS, 0.0);
            if (maxStreak > previous) {
                newRecords.add(PersonalRecord.builder()
                        .recordType(PersonalRecordType.LONGEST_STREAK_DAYS)
                        .recordValue(maxStreak)
                        .achievedAt(streakEnd)
                        .previousValue(previous > 0 ? previous : null)
                        .improvementPercent(previous > 0 ? Math.round((maxStreak - previous) / previous * 1000.0) / 10.0 : null)
                        .build());
            }
        }

        Map<LocalDate, Long> weeks = activities.stream()
                .filter(a -> a.getStartedAt() != null)
                .collect(Collectors.groupingBy(
                        a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate().with(DayOfWeek.MONDAY),
                        Collectors.counting()
                ));

        List<LocalDate> activeWeeks = new ArrayList<>(weeks.keySet());
        activeWeeks.sort(null);
        int maxWeekStreak = 0;
        LocalDate lastWeek = null;
        int currentWeekStreak = activeWeeks.isEmpty() ? 0 : 1;
        for (int i = 1; i < activeWeeks.size(); i++) {
            if (activeWeeks.get(i).equals(activeWeeks.get(i - 1).plusWeeks(1))) {
                currentWeekStreak++;
            } else {
                if (currentWeekStreak > maxWeekStreak) { maxWeekStreak = currentWeekStreak; lastWeek = activeWeeks.get(i - 1); }
                currentWeekStreak = 1;
            }
        }
        if (currentWeekStreak > maxWeekStreak) { maxWeekStreak = currentWeekStreak; lastWeek = activeWeeks.get(activeWeeks.size() - 1); }
        // the streak was set on its last active day
        LocalDate weekStreakEnd = null;
        for (LocalDate day : sorted) {
            if (lastWeek != null && !day.isAfter(lastWeek.plusDays(6))) weekStreakEnd = day;
        }

        if (maxWeekStreak > 0) {
            double previous = bests.getOrDefault(PersonalRecordType.LONGEST_STREAK_WEEKS, 0.0);
            if (maxWeekStreak > previous) {
                newRecords.add(PersonalRecord.builder()
                        .recordType(PersonalRecordType.LONGEST_STREAK_WEEKS)
                        .recordValue(maxWeekStreak)
                        .achievedAt(weekStreakEnd)
                        .previousValue(previous > 0 ? previous : null)
                        .improvementPercent(previous > 0 ? Math.round((maxWeekStreak - previous) / previous * 1000.0) / 10.0 : null)
                        .build());
            }
        }
    }

    private void checkTssRecords(List<ActivityCoreView> rides, Map<PersonalRecordType, Double> bests,
                                 List<PersonalRecord> newRecords) {
        List<ActivityCoreView> activities = measuredPower(rides);
        var activityIds = activities.stream().map(ActivityCoreView::getId).toList();
        var tssMap = metricRepository.findNumericValues(activityIds, MetricNames.TSS);

        for (var a : activities) {
            var tss = tssMap.get(a.getId());
            if (tss != null) {
                double current = Math.round(tss.doubleValue());
                double previous = bests.getOrDefault(PersonalRecordType.HIGHEST_TSS_SESSION, 0.0);
                if (current > previous) {
                    newRecords.add(PersonalRecord.builder()
                            .recordType(PersonalRecordType.HIGHEST_TSS_SESSION)
                            .recordValue(Math.round(current))
                            .activityId(a.getId())
                            .achievedAt(a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                            .previousValue(previous > 0 ? previous : null)
                            .improvementPercent(previous > 0 ? Math.round((current - previous) / previous * 1000.0) / 10.0 : null)
                            .build());
                    bests.put(PersonalRecordType.HIGHEST_TSS_SESSION, current);
                }
            }
        }
    }

    /** Rides with a power meter that is not known to have failed (DECISIONS "Sensor trust"); a suspect one still counts. */
    private List<ActivityCoreView> measuredPower(List<ActivityCoreView> rides) {
        SensorTrustSnapshot trust = sensorQualityService.snapshot();
        return rides.stream().filter(a -> Boolean.TRUE.equals(a.getDeviceWatts()))
                .filter(a -> trust.trust(a.getId(), a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate(), SensorType.POWER)
                        != SensorTrust.UNTRUSTED)
                .toList();
    }

    private void checkSingleActivityRecord(List<ActivityCoreView> activities, Map<PersonalRecordType, Double> bests,
                                           List<PersonalRecord> newRecords, PersonalRecordType type,
                                           java.util.function.Function<ActivityCoreView, Double> extractor, String label) {
        double previous = bests.getOrDefault(type, 0.0);

        for (var a : activities) {
            Double raw = extractor.apply(a);
            if (raw == null) continue;
            double val = Math.round(raw * 10.0) / 10.0; // compared as stored, or each sync re-adds the same record
            if (val <= previous || !isPlausible(type, val)) continue;
            newRecords.add(PersonalRecord.builder()
                    .recordType(type)
                    .recordValue(Math.round(val * 10.0) / 10.0)
                    .activityId(a.getId())
                    .achievedAt(a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                    .previousValue(previous > 0 ? previous : null)
                    .improvementPercent(previous > 0 ? Math.round((val - previous) / previous * 1000.0) / 10.0 : null)
                    .build());
            previous = val;
            bests.put(type, val);
        }
    }

    private boolean isPlausible(PersonalRecordType type, double value) {
        return switch (type) {
            case BEST_5S_POWER -> ActivityDataQualityPolicy.isPlausiblePower(value, 5);
            case BEST_1MIN_POWER -> ActivityDataQualityPolicy.isPlausiblePower(value, 60);
            case BEST_5MIN_POWER -> ActivityDataQualityPolicy.isPlausiblePower(value, 300);
            case BEST_20MIN_POWER -> ActivityDataQualityPolicy.isPlausiblePower(value, 1200);
            case FASTEST_AVG_SPEED, FASTEST_40KM -> ActivityDataQualityPolicy.isPlausibleSpeedKmh(value);
            case LONGEST_RIDE -> ActivityDataQualityPolicy.isPlausiblePositive(value, 1_500);
            case MOST_ELEVATION_SINGLE, MOST_ELEVATION_WEEK ->
                    ActivityDataQualityPolicy.isPlausiblePositive(value, 30_000);
            case LONGEST_DURATION -> ActivityDataQualityPolicy.isPlausiblePositive(value, 48 * 60);
            case MOST_WEEKLY_HOURS -> ActivityDataQualityPolicy.isPlausiblePositive(value, 168);
            case LONGEST_STREAK_DAYS, LONGEST_STREAK_WEEKS ->
                    ActivityDataQualityPolicy.isPlausiblePositive(value, 20_000);
            case HIGHEST_TSS_SESSION -> ActivityDataQualityPolicy.isPlausiblePositive(value, 1_000);
        };
    }

    private Double estimate40kmSpeed(ActivityCoreView core) {
        // streams are heavy: load them only for rides long enough to contain a 40 km stretch
        if (core.getDistanceM() == null || core.getDistanceM().doubleValue() < 40_000) return null;
        Activity activity = activityRepository.findById(core.getId()).orElse(null);
        if (activity == null) return null;
        double[] distance = activity.getDistanceStream();
        int[] time = activity.getTimeStream();
        if (distance == null || time == null || distance.length != time.length || distance.length < 2) {
            return null;
        }

        double bestKmh = 0;
        int end = 1;
        for (int start = 0; start < distance.length - 1; start++) {
            if (end <= start) end = start + 1;
            while (end < distance.length && distance[end] - distance[start] < 40_000) {
                end++;
            }
            if (end >= distance.length) break;
            int durationSeconds = time[end] - time[start];
            if (durationSeconds > 0) {
                bestKmh = Math.max(bestKmh, 40.0 / (durationSeconds / 3600.0));
            }
        }
        return bestKmh > 0 ? bestKmh : null;
    }

    private double toDouble(BigDecimal value) {
        return value != null ? value.doubleValue() : 0.0;
    }
}
