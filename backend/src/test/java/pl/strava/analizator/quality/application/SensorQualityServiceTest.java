package pl.strava.analizator.quality.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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
import pl.strava.analizator.quality.domain.CalibrationVerdict;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamAnomalyDetector;
import pl.strava.analizator.quality.domain.StreamQuality;
import pl.strava.analizator.quality.domain.StreamVerdict;

@ExtendWith(MockitoExtension.class)
class SensorQualityServiceTest {

    @Mock private ActivityReadRepository readRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private SensorQualityRepository repository;
    @Mock private WeightRepository weightRepository;
    @Mock private AthleteProfileRepository profileRepository;

    private SensorQualityService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        service = new SensorQualityService(readRepository, activityRepository, repository, weightRepository,
                profileRepository, clock, 9.0);
    }

    @Test
    void riderMassUsesTheLatestWeightBeforeTheRide() {
        List<WeightRecord> weights = List.of(weight(LocalDate.of(2023, 1, 1), "90"), weight(LocalDate.of(2025, 1, 1), "84"));

        assertThat(SensorQualityService.riderMass(LocalDate.of(2024, 6, 1), weights, null)).isEqualTo(90.0);
        assertThat(SensorQualityService.riderMass(LocalDate.of(2025, 6, 1), weights, null)).isEqualTo(84.0);
        assertThat(SensorQualityService.riderMass(LocalDate.of(2020, 6, 1), weights, null)).isEqualTo(90.0);
        assertThat(SensorQualityService.riderMass(LocalDate.of(2020, 6, 1), List.of(),
                AthleteProfile.builder().weightKg(new BigDecimal("118")).build())).isEqualTo(118.0);
    }

    @Test
    void assessesOnlyRidesNotCheckedWithTheCurrentDetector() {
        UUID done = UUID.randomUUID();
        UUID pending = UUID.randomUUID();
        OffsetDateTime start = OffsetDateTime.parse("2026-05-01T08:00:00Z");
        when(readRepository.findSummaries(any(), any(), any(), any(), anyInt(), anyInt())).thenReturn(new ActivityCorePage(
                List.of(ActivityCoreView.builder().id(done).startedAt(start).build(),
                        ActivityCoreView.builder().id(pending).startedAt(start.plusDays(1)).build()), 2, 0, 100, 1));
        when(repository.findAssessedStrictness(SensorQualityService.ASSESSMENT_VERSION)).thenReturn(Map.of(done, false));
        when(repository.findPeriods()).thenReturn(List.of());
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of());
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityRepository.findById(pending)).thenReturn(Optional.of(indoorRide(pending, start.plusDays(1))));

        int assessed = service.assessPending();

        assertThat(assessed).isEqualTo(1);
        ArgumentCaptor<StreamQuality> captor = ArgumentCaptor.forClass(StreamQuality.class);
        verify(repository, org.mockito.Mockito.times(2)).saveStreamQuality(eq(pending), captor.capture(), anyInt(), anyInt(),
                eq(SensorQualityService.ASSESSMENT_VERSION), eq(false));
        assertThat(captor.getAllValues()).extracting(StreamQuality::sensor).containsExactly(SensorType.POWER, SensorType.HR);
        assertThat(captor.getAllValues()).extracting(StreamQuality::verdict).containsOnly(StreamVerdict.OK);
        // indoor rides have no road physics to check the meter against
        verify(repository, never()).saveCalibration(any(), any(), any(), any(), anyString());
    }

    @Test
    void aRideIsCheckedAgainWhenItsDayBecomesStrictOrStopsBeingStrict() {
        UUID becameStrict = UUID.randomUUID();
        UUID noLongerStrict = UUID.randomUUID();
        UUID stillStrict = UUID.randomUUID();
        OffsetDateTime inside = OffsetDateTime.parse("2026-05-01T08:00:00Z");
        OffsetDateTime outside = OffsetDateTime.parse("2026-07-01T08:00:00Z");
        when(readRepository.findSummaries(any(), any(), any(), any(), anyInt(), anyInt())).thenReturn(new ActivityCorePage(
                List.of(ActivityCoreView.builder().id(becameStrict).startedAt(inside).build(),
                        ActivityCoreView.builder().id(noLongerStrict).startedAt(outside).build(),
                        ActivityCoreView.builder().id(stillStrict).startedAt(inside).build()), 3, 0, 100, 1));
        when(repository.findAssessedStrictness(SensorQualityService.ASSESSMENT_VERSION))
                .thenReturn(Map.of(becameStrict, false, noLongerStrict, true, stillStrict, true));
        when(repository.findPeriods()).thenReturn(List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                LocalDate.of(2026, 4, 20), LocalDate.of(2026, 5, 10), SensorTrust.UNTRUSTED, false, PeriodStatus.PROPOSED, "DETECTED", null)));
        when(activityRepository.findById(becameStrict)).thenReturn(Optional.of(indoorRide(becameStrict, inside)));
        when(activityRepository.findById(noLongerStrict)).thenReturn(Optional.of(indoorRide(noLongerStrict, outside)));

        assertThat(service.assessPending()).isEqualTo(2);

        verify(repository).saveStreamQuality(eq(becameStrict), argThat(quality -> quality.sensor() == SensorType.POWER),
                anyInt(), anyInt(), anyString(), eq(true));
        verify(repository).saveStreamQuality(eq(noLongerStrict), argThat(quality -> quality.sensor() == SensorType.POWER),
                anyInt(), anyInt(), anyString(), eq(false));
        verify(activityRepository, never()).findById(stillStrict);
    }

    @Test
    void persistentMeterDriftBecomesAProposalUnlessAlreadyRejected() {
        List<ActivityCalibration> calibrations = new ArrayList<>();
        LocalDate day = LocalDate.of(2023, 3, 1);
        for (int i = 0; i < 20; i++) {
            double ratio = i >= 5 && i < 12 ? 1.2 : 1.0;
            calibrations.add(new ActivityCalibration(UUID.randomUUID(), day.plusDays(i * 4L), ratio, 8,
                    ratio > 1.1 ? CalibrationVerdict.OUT_OF_BAND : CalibrationVerdict.OK, 127.0));
        }
        when(repository.findCalibrations()).thenReturn(calibrations);
        when(repository.findPeriods()).thenReturn(List.of());

        List<SensorPeriod> proposals = service.refreshProposals();

        assertThat(proposals).singleElement().satisfies(period -> {
            assertThat(period.status()).isEqualTo(PeriodStatus.PROPOSED);
            assertThat(period.trust()).isEqualTo(SensorTrust.UNTRUSTED);
            assertThat(period.from()).isEqualTo(day.plusDays(20));
            assertThat(period.to()).isEqualTo(day.plusDays(44));
        });
        verify(repository).replaceProposals(eq(SensorType.POWER), anyList());

        when(repository.findPeriods()).thenReturn(List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                day.plusDays(20), day.plusDays(44), SensorTrust.UNTRUSTED, false, PeriodStatus.REJECTED, "DETECTED", null)));

        assertThat(service.refreshProposals()).isEmpty();

        // a rejected window a day off the new proposal, and a confirmed one, still settle it
        when(repository.findPeriods()).thenReturn(List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                day.plusDays(24), day.plusDays(44), SensorTrust.UNTRUSTED, false, PeriodStatus.REJECTED, "DETECTED", null)));
        assertThat(service.refreshProposals()).isEmpty();
        when(repository.findPeriods()).thenReturn(List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                day.plusDays(20), day.plusDays(44), SensorTrust.UNTRUSTED, false, PeriodStatus.ACTIVE, "DETECTED", null)));
        assertThat(service.refreshProposals()).isEmpty();
    }

    @ParameterizedTest
    @EnumSource(value = SensorTrust.class, names = {"TRUSTED", "SUSPECT"})
    void aWidePeriodDoesNotSilenceAProposal(SensorTrust wide) {
        List<ActivityCalibration> calibrations = new ArrayList<>();
        LocalDate day = LocalDate.of(2023, 3, 1);
        for (int i = 0; i < 20; i++) {
            double ratio = i >= 5 && i < 12 ? 1.2 : 1.0;
            calibrations.add(new ActivityCalibration(UUID.randomUUID(), day.plusDays(i * 4L), ratio, 8,
                    ratio > 1.1 ? CalibrationVerdict.OUT_OF_BAND : CalibrationVerdict.OK, 127.0));
        }
        when(repository.findCalibrations()).thenReturn(calibrations);
        when(repository.findPeriods()).thenReturn(List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                day, null, wide, false, PeriodStatus.ACTIVE, "USER", null)));

        assertThat(service.refreshProposals()).hasSize(1);
    }

    private static WeightRecord weight(LocalDate date, String kg) {
        return WeightRecord.builder().recordedDate(date).weightKg(new BigDecimal(kg)).build();
    }

    private static Activity indoorRide(UUID id, OffsetDateTime start) {
        int n = 600;
        int[] time = new int[n];
        int[] power = new int[n];
        int[] hr = new int[n];
        int[] cadence = new int[n];
        double[] velocity = new double[n];
        for (int i = 0; i < n; i++) {
            time[i] = i;
            power[i] = 200 + (i % 7);
            hr[i] = 140 + (i % 5);
            cadence[i] = 88 + (i % 4);
        }
        Arrays.fill(velocity, 8.0);
        return Activity.builder().id(id).sportType("cycling").startedAt(start).deviceWatts(true).trainer(true)
                .timeStream(time).powerStream(power).heartrateStream(hr).cadenceStream(cadence).velocityStream(velocity)
                .build();
    }

    @Test
    void referenceRatioIsTheMedianOfTheTrustedPeriod() {
        List<ActivityCalibration> calibrations = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            calibrations.add(new ActivityCalibration(UUID.randomUUID(), LocalDate.of(2025, 7, 1).plusDays(i), 1.04 + (i % 3) * 0.01,
                    10, CalibrationVerdict.OK, 127.0));
        }
        calibrations.add(new ActivityCalibration(UUID.randomUUID(), LocalDate.of(2023, 5, 1), 1.5, 10,
                CalibrationVerdict.OUT_OF_BAND, 127.0));
        List<SensorPeriod> periods = List.of(new SensorPeriod(UUID.randomUUID(), SensorType.POWER, LocalDate.of(2025, 6, 22),
                null, SensorTrust.TRUSTED, false, PeriodStatus.ACTIVE, "USER", null));

        assertThat(SensorQualityService.referenceRatio(calibrations, periods)).isEqualTo(1.05);
        assertThat(SensorQualityService.referenceRatio(calibrations, List.of())).isEqualTo(1.0);

        // a confirmed failure window inside the open trusted period does not shift the reference
        for (int i = 0; i < 12; i++) {
            calibrations.add(new ActivityCalibration(UUID.randomUUID(), LocalDate.of(2025, 9, 1).plusDays(i), 1.4,
                    10, CalibrationVerdict.OUT_OF_BAND, 127.0));
        }
        List<SensorPeriod> withFailure = List.of(periods.getFirst(), new SensorPeriod(UUID.randomUUID(), SensorType.POWER,
                LocalDate.of(2025, 9, 1), LocalDate.of(2025, 9, 30), SensorTrust.UNTRUSTED, false, PeriodStatus.ACTIVE,
                "DETECTED", null));
        assertThat(SensorQualityService.referenceRatio(calibrations, withFailure)).isEqualTo(1.05);
    }
}
