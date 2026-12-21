package pl.strava.analizator.form.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.fitness.ForecastService;
import pl.strava.analizator.application.fitness.HrModelService;
import pl.strava.analizator.application.fitness.TrainingStateService;
import pl.strava.analizator.quality.application.SensorQualityService;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.EffortResidual;
import pl.strava.analizator.form.domain.ExpectedEffort;
import pl.strava.analizator.form.domain.FormAggregator;
import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormModelResult;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.form.domain.FormSampleBuilder;
import pl.strava.analizator.form.domain.FormScores;
import pl.strava.analizator.form.domain.FormValidator;
import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.form.domain.port.FormModelPort;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.domain.vo.DateRange;

/**
 * Trains the day-form model walk-forward and replaces the stored scores. A failed run is recorded and
 * leaves the previous scores untouched.
 */
@Service
@RequiredArgsConstructor
public class FormModelTrainingService {

    private static final int MAX_ERROR_LENGTH = 4000;

    private final SensorQualityService sensorQualityService;
    private final FormDatasetService datasetService;
    private final FormModelPort modelPort;
    private final FormScoreRepository repository;
    private final DailyMetricRepository dailyMetricRepository;
    private final HrModelService hrModelService;
    private final TrainingStateService trainingStateService;
    private final ForecastService forecastService;
    private final Clock clock;
    private final FormAggregator aggregator = new FormAggregator();

    public boolean isEnabled() {
        return modelPort.isEnabled();
    }

    public FormModelRun train(Consumer<String> stageListener) {
        if (!modelPort.isEnabled()) {
            throw new FormModelDisabledException();
        }
        FormModelRun run = repository.saveRun(FormModelRun.builder()
                .modelKind(FormModelRun.KIND_DAY_FORM).status("RUNNING").startedAt(Instant.now(clock)).build());
        try {
            stageListener.accept("ASSESS_QUALITY");
            sensorQualityService.assessPending();
            sensorQualityService.refreshProposals();
            stageListener.accept("BUILD_FEATURES");
            List<FormEffortSample> samples = datasetService.buildSamples();
            stageListener.accept("TRAIN_SCORE");
            FormModelResult result = modelPort.walkForward(samples);
            stageListener.accept("PERSIST");
            List<EffortForm> efforts = samples.stream().map(sample -> effortForm(sample, result)).toList();
            List<EffortResidual> residuals = IntStream.range(0, samples.size())
                    .mapToObj(index -> residual(samples.get(index), efforts.get(index))).toList();
            FormScores scores = aggregator.aggregate(residuals, datasetService.cyclingDates());
            repository.replaceScores(run.getId(), efforts, scores.activities(), scores.days());
            Map<String, Object> metrics = new LinkedHashMap<>(result.metrics());
            metrics.put("pipeline", Map.of("samples", FormSampleBuilder.VERSION, "aggregator", FormAggregator.VERSION));
            metrics.put("validation", validate(residuals, scores));
            stageListener.accept("HR_MODEL");
            metrics.put("hrModel", refreshHrModel());
            stageListener.accept("TRAINING_STATE");
            metrics.put("trainingState", refreshTrainingState());
            stageListener.accept("FORECAST");
            metrics.put("forecast", runForecast());
            return repository.saveRun(run.toBuilder()
                    .status("COMPLETED")
                    .modelVersion(result.modelVersion())
                    .metrics(metrics)
                    .rowCount(samples.size())
                    .trainingFingerprint(fingerprint(samples))
                    .completedAt(Instant.now(clock))
                    .build());
        } catch (RuntimeException exception) {
            String message = exception.getMessage() != null ? exception.getMessage() : exception.getClass().getSimpleName();
            repository.saveRun(run.toBuilder()
                    .status("FAILED")
                    .errorMessage(message.length() <= MAX_ERROR_LENGTH ? message : message.substring(0, MAX_ERROR_LENGTH))
                    .completedAt(Instant.now(clock))
                    .build());
            throw exception;
        }
    }

    /** The HR model is a separate signal: its failure is recorded but never discards the form scores. */
    private Map<String, Object> refreshHrModel() {
        try {
            HrModelResult result = hrModelService.refresh();
            return Map.of("status", "COMPLETED", "modelVersion", result.modelVersion(), "days", result.days().size(),
                    "rides", result.rides().size());
        } catch (RuntimeException exception) {
            return Map.of("status", "FAILED", "error", String.valueOf(exception.getMessage()));
        }
    }

    private Map<String, Object> runForecast() {
        try {
            return forecastService.forecast();
        } catch (RuntimeException exception) {
            return Map.of("status", "FAILED", "error", String.valueOf(exception.getMessage()));
        }
    }

    private Map<String, Object> refreshTrainingState() {
        try {
            var states = trainingStateService.refresh();
            return Map.of("status", "COMPLETED", "days", states.size());
        } catch (RuntimeException exception) {
            return Map.of("status", "FAILED", "error", String.valueOf(exception.getMessage()));
        }
    }

    /** Validity diagnostics; a failure here must never lose the freshly computed scores. */
    private Object validate(List<EffortResidual> residuals, FormScores scores) {
        try {
            LocalDate today = LocalDate.now(clock);
            Map<LocalDate, Double> tss = new java.util.HashMap<>();
            dailyMetricRepository.findNumericSeries("daily_tss", DateRange.of(LocalDate.of(2000, 1, 1), today.plusDays(1)))
                    .forEach((date, value) -> tss.put(date, value.doubleValue()));
            return new FormValidator().validate(residuals, scores, tss,
                    FormValidator.dates(datasetService.activityDates()));
        } catch (RuntimeException exception) {
            return Map.of("error", String.valueOf(exception.getMessage()));
        }
    }

    private static EffortForm effortForm(FormEffortSample sample, FormModelResult result) {
        ExpectedEffort expected = result.predictions().get(sample.effortId());
        Double expectedLogSpeed = expected != null ? expected.logSpeed() : null;
        Double expectedLogPower = expected != null && sample.logPower() != null ? expected.logPower() : null;
        return new EffortForm(sample.effortId(), sample.activityId(), sample.segmentId(),
                expectedLogSpeed != null ? Math.exp(expectedLogSpeed) : null,
                expectedLogSpeed != null ? sample.logSpeed() - expectedLogSpeed : null,
                expectedLogPower != null ? Math.exp(expectedLogPower) : null,
                expectedLogPower != null ? sample.logPower() - expectedLogPower : null);
    }

    private static EffortResidual residual(FormEffortSample sample, EffortForm effort) {
        return new EffortResidual(sample.effortId(), sample.activityId(), sample.date(), effort.speedResidual(),
                effort.powerResidual(), sample.priorCount(), sample.durationSec(), sample.powerTrustWeight());
    }

    private static String fingerprint(List<FormEffortSample> samples) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            samples.forEach(sample -> digest.update(sample.toString().getBytes(StandardCharsets.UTF_8)));
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
