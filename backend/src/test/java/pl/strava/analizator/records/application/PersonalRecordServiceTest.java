package pl.strava.analizator.records.application;

import static org.mockito.Mockito.lenient;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.quality.application.SensorQualityService;
import pl.strava.analizator.quality.application.SensorTrustSnapshot;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.records.domain.PersonalRecord;
import pl.strava.analizator.domain.vo.BestEfforts;
import pl.strava.analizator.records.domain.PersonalRecordType;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.records.domain.port.PersonalRecordRepository;

@ExtendWith(MockitoExtension.class)
class PersonalRecordServiceTest {

    @Mock private PersonalRecordRepository recordRepository;
    @Mock private ActivityReadRepository activityReadRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private ActivityMetricRepository metricRepository;
    @Mock private SensorQualityService sensorQualityService;
    @Mock private SensorTrustSnapshot trust;

    private PersonalRecordService service;

    @BeforeEach
    void setUp() {
        service = new PersonalRecordService(recordRepository, activityReadRepository, activityRepository, metricRepository, sensorQualityService, java.time.Clock.systemDefaultZone());
        lenient().when(sensorQualityService.snapshot()).thenReturn(trust);
        lenient().when(trust.trust(any(), any(), any())).thenReturn(SensorTrust.TRUSTED);
    }

    @Test
    void detectNewRecords_mergesDuplicateExistingTypesAndUsesChronologicalPowerCurveEfforts() {
        PersonalRecord olderRecord = PersonalRecord.builder()
                .recordType(PersonalRecordType.BEST_5MIN_POWER)
                .recordValue(260)
                .build();
        PersonalRecord newerRecord = PersonalRecord.builder()
                .recordType(PersonalRecordType.BEST_5MIN_POWER)
                .recordValue(280)
                .build();
        when(recordRepository.findAll()).thenReturn(List.of(olderRecord, newerRecord));

        UUID olderId = UUID.randomUUID();
        UUID newerId = UUID.randomUUID();
        ActivityCoreView newer = activity(newerId, 2024, 6, 2);
        ActivityCoreView older = activity(olderId, 2024, 6, 1);
        when(activityReadRepository.findAllCores()).thenReturn(List.of(newer, older));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(
                olderId, BestEfforts.fromJson(Map.of("efforts", Map.of("300", 290.0))),
                newerId, BestEfforts.fromJson(Map.of("efforts", Map.of("300", 310.0)))));

        List<PersonalRecord> records = service.detectNewRecords();

        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.BEST_5MIN_POWER)
                .extracting(PersonalRecord::getRecordValue)
                .containsExactly(290.0, 310.0);
        verify(recordRepository).save(org.mockito.ArgumentMatchers.argThat(record ->
                record.getRecordType() == PersonalRecordType.BEST_5MIN_POWER
                        && record.getRecordValue() == 310.0));
    }

    @Test
    void aRecordStoredRoundedIsNotSetAgainByItsOwnRide() {
        UUID id = UUID.randomUUID();
        when(recordRepository.findAll()).thenReturn(List.of(PersonalRecord.builder()
                .recordType(PersonalRecordType.BEST_5MIN_POWER).recordValue(312.3).activityId(id).build()));
        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity(id, 2024, 6, 1)));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(
                id, BestEfforts.fromJson(Map.of("efforts", Map.of("300", 312.34)))));

        assertThat(service.detectNewRecords()).noneMatch(r -> r.getRecordType() == PersonalRecordType.BEST_5MIN_POWER);
    }

    @Test
    void estimatedPowerSetsNoPowerRecord() {
        UUID id = UUID.randomUUID();
        when(recordRepository.findAll()).thenReturn(List.of());
        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity(id, 2024, 6, 1).toBuilder().deviceWatts(false).build()));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(
                id, BestEfforts.fromJson(Map.of("efforts", Map.of("5", 900.0)))));

        assertThat(service.detectNewRecords()).noneMatch(r -> r.getRecordType() == PersonalRecordType.BEST_5S_POWER);
    }

    @Test
    void aFailedMeterSetsNoPowerRecordButASuspectOneDoes() {
        UUID failed = UUID.randomUUID();
        UUID suspect = UUID.randomUUID();
        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity(failed, 2024, 6, 1), activity(suspect, 2024, 6, 2)));
        when(trust.trust(eq(failed), any(), eq(SensorType.POWER))).thenReturn(SensorTrust.UNTRUSTED);
        when(trust.trust(eq(suspect), any(), eq(SensorType.POWER))).thenReturn(SensorTrust.SUSPECT);
        BestEfforts failedCurve = BestEfforts.fromJson(Map.of("efforts", Map.of("5", 2080.0)));
        BestEfforts suspectCurve = BestEfforts.fromJson(Map.of("efforts", Map.of("5", 900.0)));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(failed, failedCurve, suspect, suspectCurve));

        assertThat(service.rebuildRecords()).filteredOn(r -> r.getRecordType() == PersonalRecordType.BEST_5S_POWER)
                .extracting(PersonalRecord::getRecordValue).containsExactly(900.0);
    }

    @Test
    void aStreakIsDatedOnItsLastDayNotToday() {
        when(recordRepository.findAll()).thenReturn(List.of());
        when(activityReadRepository.findAllCores()).thenReturn(List.of(
                activity(UUID.randomUUID(), 2023, 3, 1), activity(UUID.randomUUID(), 2023, 3, 2), activity(UUID.randomUUID(), 2023, 3, 3)));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of());

        assertThat(service.detectNewRecords()).filteredOn(r -> r.getRecordType() == PersonalRecordType.LONGEST_STREAK_DAYS)
                .extracting(PersonalRecord::getAchievedAt).containsExactly(java.time.LocalDate.of(2023, 3, 3));
    }

    @Test
    void detectNewRecords_failsWhenPowerCurvesCannotBeRead() {
        when(recordRepository.findAll()).thenReturn(List.of());
        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity(UUID.randomUUID(), 2024, 6, 1)));
        when(metricRepository.findPowerCurves(any())).thenThrow(new IllegalStateException("db down"));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.detectNewRecords())
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void detectNewRecords_rejectsImplausiblePowerOutlier() {
        when(recordRepository.findAll()).thenReturn(List.of());
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = activity(activityId, 2024, 6, 1);
        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(
                activityId, BestEfforts.fromJson(Map.of("efforts", Map.of("5", 5000.0)))));

        List<PersonalRecord> records = service.detectNewRecords();

        assertThat(records).noneMatch(record -> record.getRecordType() == PersonalRecordType.BEST_5S_POWER);
    }

    @Test
    void detectNewRecords_runsAndVirtualRidesDoNotSetOutdoorRecords() {
        when(recordRepository.findAll()).thenReturn(List.of());
        ActivityCoreView ride = withSport("cycling", 1, 40_000, 400);
        ActivityCoreView zwift = withSport("virtual_ride", 2, 100_000, 2000);
        ActivityCoreView run = withSport("running", 3, 42_000, 900);
        when(activityReadRepository.findAllCores()).thenReturn(List.of(ride, zwift, run));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of(
                zwift.getId(), BestEfforts.fromJson(Map.of("efforts", Map.of("300", 330.0)))));

        List<PersonalRecord> records = service.detectNewRecords();

        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.LONGEST_RIDE)
                .extracting(PersonalRecord::getRecordValue).containsExactly(40.0);
        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.MOST_ELEVATION_SINGLE)
                .extracting(PersonalRecord::getRecordValue).containsExactly(400.0);
        // indoor power is real power
        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.BEST_5MIN_POWER)
                .extracting(PersonalRecord::getRecordValue).containsExactly(330.0);
    }

    @Test
    void rebuildRecords_replacesStoredRecordsWithRideOnlyOnesAndIsIdempotent() {
        ActivityCoreView strength = withSport("WeightTraining", 1, 0, 0).toBuilder().movingTimeSec(7 * 3600).build();
        ActivityCoreView walk = withSport("Walk", 2, 5_000, 900);
        ActivityCoreView ride1 = withSport("Ride", 3, 50_000, 300).toBuilder().movingTimeSec(7200).build();
        ActivityCoreView ride2 = withSport("Ride", 4, 80_000, 500).toBuilder().movingTimeSec(10800).build();
        when(activityReadRepository.findAllCores()).thenReturn(List.of(ride2, strength, walk, ride1));
        when(metricRepository.findPowerCurves(any())).thenReturn(Map.of());
        when(metricRepository.findNumericValues(any(), any())).thenReturn(Map.of());

        List<PersonalRecord> first = service.rebuildRecords();
        List<PersonalRecord> second = service.rebuildRecords();

        assertThat(first).noneMatch(r -> r.getRecordValue() == 420.0 || r.getRecordValue() == 900.0);
        assertThat(first).filteredOn(r -> r.getRecordType() == PersonalRecordType.LONGEST_DURATION)
                .extracting(PersonalRecord::getRecordValue).containsExactly(120.0, 180.0);
        // chronological history: the second ride improves on the first
        assertThat(first).filteredOn(r -> r.getRecordType() == PersonalRecordType.LONGEST_RIDE)
                .extracting(PersonalRecord::getPreviousValue).containsExactly(null, 50.0);
        assertThat(first).filteredOn(r -> r.getRecordType() == PersonalRecordType.MOST_ELEVATION_SINGLE)
                .extracting(PersonalRecord::getRecordValue).containsExactly(300.0, 500.0);
        assertThat(second).usingRecursiveComparison().isEqualTo(first);
        org.mockito.Mockito.verify(recordRepository, org.mockito.Mockito.times(2)).deleteAll();
        org.mockito.Mockito.verify(recordRepository, org.mockito.Mockito.never()).findAll();
    }

    @Test
    void averageSpeedNeedsTwentyKmAndEBikesAreNoSpeedOrDistanceRecord() {
        ActivityCoreView sprint = withSport("cycling", 1, 19_900, 10).toBuilder().avgSpeedMs(java.math.BigDecimal.valueOf(12)).build();
        ActivityCoreView ebike = withSport("cycling", 2, 90_000, 10).toBuilder().stravaSportType("EBikeRide")
                .avgSpeedMs(java.math.BigDecimal.valueOf(9)).build();
        ActivityCoreView ride = withSport("cycling", 3, 30_000, 10).toBuilder().avgSpeedMs(java.math.BigDecimal.valueOf(7)).build();
        when(activityReadRepository.findAllCores()).thenReturn(List.of(sprint, ebike, ride));

        List<PersonalRecord> records = service.rebuildRecords();

        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.FASTEST_AVG_SPEED)
                .extracting(PersonalRecord::getActivityId).containsExactly(ride.getId());
        assertThat(records).filteredOn(r -> r.getRecordType() == PersonalRecordType.LONGEST_RIDE)
                .extracting(PersonalRecord::getActivityId).doesNotContain(ebike.getId());
    }

    private ActivityCoreView withSport(String sport, int day, int distanceM, int elevationM) {
        return activity(UUID.randomUUID(), 2024, 6, day).toBuilder().sportType(sport)
                .distanceM(java.math.BigDecimal.valueOf(distanceM))
                .elevationGainM(java.math.BigDecimal.valueOf(elevationM)).build();
    }

    private ActivityCoreView activity(UUID id, int year, int month, int day) {
        return ActivityCoreView.builder()
                .id(id)
                .sportType("cycling")
                .deviceWatts(true)
                .startedAt(OffsetDateTime.of(year, month, day, 8, 0, 0, 0, ZoneOffset.UTC))
                .build();
    }
}
