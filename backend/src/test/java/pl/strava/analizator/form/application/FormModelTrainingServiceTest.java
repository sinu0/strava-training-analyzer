package pl.strava.analizator.form.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.ExpectedEffort;
import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormModelResult;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.form.domain.port.FormModelPort;
import pl.strava.analizator.form.domain.port.FormScoreRepository;

@ExtendWith(MockitoExtension.class)
class FormModelTrainingServiceTest {

    @Mock private pl.strava.analizator.quality.application.SensorQualityService sensorQualityService;
    @Mock private FormDatasetService datasetService;
    @Mock private FormModelPort modelPort;
    @Mock private FormScoreRepository repository;
    @Mock private pl.strava.analizator.domain.port.DailyMetricRepository dailyMetricRepository;
    @Mock private pl.strava.analizator.application.fitness.HrModelService hrModelService;
    @Mock private pl.strava.analizator.application.fitness.TrainingStateService trainingStateService;
    @Mock private pl.strava.analizator.application.fitness.ForecastService forecastService;
    @Captor private ArgumentCaptor<List<EffortForm>> effortCaptor;
    @Captor private ArgumentCaptor<List<ActivityFormScore>> activityCaptor;
    @Captor private ArgumentCaptor<List<DailyFormScore>> dayCaptor;

    private FormModelTrainingService service;
    private final List<FormModelRun> savedRuns = new ArrayList<>();

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        service = new FormModelTrainingService(sensorQualityService, datasetService, modelPort, repository, dailyMetricRepository, hrModelService, trainingStateService, forecastService, clock);
    }

    @Test
    void refusesToTrainWhenMlIsDisabled() {
        when(modelPort.isEnabled()).thenReturn(false);

        assertThatThrownBy(() -> service.train(stage -> { })).isInstanceOf(FormModelDisabledException.class);
        verify(repository, never()).saveRun(any());
    }

    @Test
    void computesResidualsAgainstOutOfSamplePredictionsAndStoresScores() {
        recordRuns();
        when(modelPort.isEnabled()).thenReturn(true);
        FormEffortSample withPower = sample(Math.log(5.0), Math.log(250));
        FormEffortSample speedOnly = sample(Math.log(6.0), null);
        FormEffortSample unscored = sample(Math.log(4.0), null);
        when(datasetService.buildSamples()).thenReturn(List.of(withPower, speedOnly, unscored));
        when(modelPort.walkForward(anyList())).thenReturn(new FormModelResult("day-form-1",
                Map.of("speed", Map.of("champion", "lightgbm")),
                Map.of(withPower.effortId(), new ExpectedEffort(Math.log(4.8), Math.log(240)),
                        speedOnly.effortId(), new ExpectedEffort(Math.log(6.3), Math.log(999)))));
        List<String> stages = new ArrayList<>();

        FormModelRun run = service.train(stages::add);

        assertThat(stages).containsExactly("ASSESS_QUALITY", "BUILD_FEATURES", "TRAIN_SCORE", "PERSIST", "HR_MODEL", "TRAINING_STATE", "FORECAST");
        verify(repository).replaceScores(eq(run.getId()), effortCaptor.capture(), activityCaptor.capture(), dayCaptor.capture());
        Map<UUID, EffortForm> efforts = effortCaptor.getValue().stream()
                .collect(java.util.stream.Collectors.toMap(EffortForm::effortId, effort -> effort));
        assertThat(efforts.get(withPower.effortId()).speedResidual()).isCloseTo(Math.log(5.0 / 4.8), within(1e-9));
        assertThat(efforts.get(withPower.effortId()).powerResidual()).isCloseTo(Math.log(250.0 / 240), within(1e-9));
        assertThat(efforts.get(withPower.effortId()).expectedPowerW()).isCloseTo(240.0, within(1e-6));
        // no measured power -> the power prediction is ignored
        assertThat(efforts.get(speedOnly.effortId()).powerResidual()).isNull();
        assertThat(efforts.get(speedOnly.effortId()).expectedSpeedMs()).isCloseTo(6.3, within(1e-6));
        assertThat(efforts.get(unscored.effortId()).speedResidual()).isNull();
        assertThat(activityCaptor.getValue()).hasSize(1);
        assertThat(dayCaptor.getValue()).hasSize(1);

        FormModelRun completed = savedRuns.get(savedRuns.size() - 1);
        assertThat(completed.getStatus()).isEqualTo("COMPLETED");
        assertThat(completed.getModelVersion()).isEqualTo("day-form-1");
        assertThat(completed.getRowCount()).isEqualTo(3);
        assertThat(completed.getTrainingFingerprint()).hasSize(64);
        assertThat(completed.getMetrics()).containsKeys("speed", "validation", "pipeline", "hrModel");
    }

    @Test
    void failedTrainingIsRecordedAndKeepsPreviousScores() {
        recordRuns();
        when(modelPort.isEnabled()).thenReturn(true);
        when(datasetService.buildSamples()).thenReturn(List.of(sample(1.6, null)));
        when(modelPort.walkForward(anyList())).thenThrow(new IllegalStateException("ML sidecar request failed: boom"));

        assertThatThrownBy(() -> service.train(stage -> { })).hasMessageContaining("boom");

        verify(repository, never()).replaceScores(any(), anyList(), anyList(), anyList());
        FormModelRun failed = savedRuns.get(savedRuns.size() - 1);
        assertThat(failed.getStatus()).isEqualTo("FAILED");
        assertThat(failed.getErrorMessage()).contains("boom");
    }

    private void recordRuns() {
        when(repository.saveRun(any())).thenAnswer(invocation -> {
            FormModelRun run = invocation.getArgument(0);
            FormModelRun saved = run.getId() == null ? run.toBuilder().id(UUID.randomUUID()).build() : run;
            savedRuns.add(saved);
            return saved;
        });
    }

    private static final UUID RIDE = UUID.randomUUID();

    private static FormEffortSample sample(double logSpeed, Double logPower) {
        return new FormEffortSample(UUID.randomUUID(), RIDE, 7L, OffsetDateTime.parse("2025-05-01T08:00:00Z"),
                LocalDate.of(2025, 5, 1), logSpeed, logPower, null, null, 2, 0, 1000, 3.0, 30.0, 200, 150.0, null,
                600.0, null, null, null, null, 10, null);
    }
}
