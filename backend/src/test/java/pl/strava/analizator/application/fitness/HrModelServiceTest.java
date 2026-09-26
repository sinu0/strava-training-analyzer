package pl.strava.analizator.application.fitness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.quality.SensorQualityService;
import pl.strava.analizator.application.quality.SensorTrustSnapshot;
import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.hrmodel.HrSeries;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityWeatherRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.HrModelPort;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.quality.ActivityStreamQuality;
import pl.strava.analizator.domain.quality.SensorTrust;
import pl.strava.analizator.domain.quality.SensorTrustResolver;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamAnomalyDetector;
import pl.strava.analizator.domain.quality.StreamVerdict;

@ExtendWith(MockitoExtension.class)
class HrModelServiceTest {

    @Mock private ActivityReadRepository readRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private ActivityWeatherRepository weatherRepository;
    @Mock private AthleteProfileRepository profileRepository;
    @Mock private SensorQualityService qualityService;
    @Mock private HrModelPort port;
    @Mock private HrModelRepository repository;

    private HrModelService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        service = new HrModelService(readRepository, activityRepository, weatherRepository, profileRepository,
                qualityService, port, repository, clock);
    }

    @Test
    void sendsOnlyTrustedOrSuspectRidesWeightedByTrust() {
        UUID trusted = UUID.randomUUID();
        UUID broken = UUID.randomUUID();
        OffsetDateTime start = OffsetDateTime.parse("2026-05-01T07:00:00Z");
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(readRepository.findSummaries(eq("cycling"), any(), any(), any(), anyInt(), anyInt())).thenReturn(new ActivityCorePage(
                List.of(core(trusted, start), core(broken, start.plusDays(1))), 2, 0, 100, 1));
        when(readRepository.findSummaries(eq("virtual_ride"), any(), any(), any(), anyInt(), anyInt()))
                .thenReturn(new ActivityCorePage(List.of(), 0, 0, 100, 0));
        Map<UUID, ActivityStreamQuality> powerQuality = Map.of(broken, new ActivityStreamQuality(broken, SensorType.POWER,
                StreamVerdict.UNTRUSTED, 100, 40, "v"));
        when(qualityService.snapshot()).thenReturn(new SensorTrustSnapshot(new SensorTrustResolver(List.of()), Map.of(),
                Map.of(), powerQuality, Map.of(), Map.of()));
        when(qualityService.resolver()).thenReturn(new SensorTrustResolver(List.of()));
        Activity ride = ride(trusted, start);
        when(activityRepository.findById(trusted)).thenReturn(Optional.of(ride));
        when(activityRepository.findById(broken)).thenReturn(Optional.of(ride(broken, start.plusDays(1))));
        StreamAnomalyDetector detector = new StreamAnomalyDetector();
        when(qualityService.check(any(), any(), any(), any())).thenAnswer(invocation -> {
            Activity activity = invocation.getArgument(0);
            var mask = invocation.getArgument(1, pl.strava.analizator.domain.quality.MovingMask.class);
            return new pl.strava.analizator.domain.quality.StreamQuality[] {
                    detector.power(activity.getTimeStream(), activity.getPowerStream(), activity.getCadenceStream(), mask),
                    detector.heartRate(activity.getTimeStream(), activity.getHeartrateStream(), activity.getCadenceStream(), mask, null)};
        });
        when(weatherRepository.findByActivityIds(any())).thenReturn(Map.of());
        when(port.rolling(anyList(), any())).thenReturn(new HrModelResult("hr-model-1", 185.0, List.of(), List.of()));

        service.refresh();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<HrSeries>> captor = ArgumentCaptor.forClass(List.class);
        verify(port).rolling(captor.capture(), eq(null));
        assertThat(captor.getValue()).singleElement().satisfies(series -> {
            assertThat(series.activityId()).isEqualTo(trusted);
            assertThat(series.weight()).isEqualTo(SensorTrust.TRUSTED.weight());
            assertThat(series.date()).isEqualTo(LocalDate.of(2026, 5, 1));
        });
        verify(repository).replaceAll(eq("hr-model-1"), eq(185.0), anyList(), anyList());
    }

    private static ActivityCoreView core(UUID id, OffsetDateTime start) {
        return ActivityCoreView.builder().id(id).startedAt(start).deviceWatts(true).avgHeartrate((short) 140).build();
    }

    private static Activity ride(UUID id, OffsetDateTime start) {
        int n = 1800;
        int[] time = new int[n];
        int[] power = new int[n];
        int[] hr = new int[n];
        int[] cadence = new int[n];
        double[] velocity = new double[n];
        for (int i = 0; i < n; i++) {
            time[i] = i;
            power[i] = 200 + (i % 9);
            hr[i] = 140 + (i / 60) % 4;
            cadence[i] = 88 + (i % 4);
        }
        Arrays.fill(velocity, 8.0);
        return Activity.builder().id(id).sportType("cycling").startedAt(start).elapsedTimeSec(n).deviceWatts(true)
                .timeStream(time).powerStream(power).heartrateStream(hr).cadenceStream(cadence).velocityStream(velocity).build();
    }
}
