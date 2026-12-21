package pl.strava.analizator.form.application;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.form.application.dto.ActivityFormDto;
import pl.strava.analizator.form.application.dto.ActivityFormSummaryDto;
import pl.strava.analizator.form.application.dto.DailyFormDto;
import pl.strava.analizator.form.application.dto.EffortFormDto;
import pl.strava.analizator.application.dto.FormAlgorithmScoreDto;
import pl.strava.analizator.form.application.dto.FormHistoryDto;
import pl.strava.analizator.form.application.dto.FormModelStatusDto;
import pl.strava.analizator.form.application.dto.FormTargetMetricsDto;
import pl.strava.analizator.application.dto.ProcessingJobDto;
import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.FormClass;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.form.domain.FormValidationReport;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.form.domain.port.FormModelPort;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.domain.port.ProcessingJobRepository;
import pl.strava.analizator.segments.domain.port.SegmentRepository;

/** Read side of the day-form model: model card, form history and per-ride breakdown. */
@Service
@RequiredArgsConstructor
public class FormScoreService {

    static final int DEFAULT_HISTORY_DAYS = 365;
    static final int HIGHLIGHT_LIMIT = 5;

    private final FormScoreRepository repository;
    private final FormModelPort modelPort;
    private final ProcessingJobRepository jobRepository;
    private final ActivityRepository activityRepository;
    private final SegmentRepository segmentRepository;
    private final Clock clock;
    private final ObjectMapper objectMapper;

    public FormModelStatusDto status() {
        Optional<FormModelRun> latest = repository.findLatestRun(FormModelRun.KIND_DAY_FORM);
        Optional<FormModelRun> completed = repository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM);
        var activeJob = jobRepository.findActive(FormModelJobService.JOB_TYPE).map(ProcessingJobDto::from).orElse(null);
        // a run cut off by a restart stays RUNNING in its table while its job is failed: without a live job it is
        // no run in progress (the page polled every 3 s and kept Retrain disabled)
        boolean orphaned = activeJob == null && latest.map(run -> "RUNNING".equals(run.getStatus())).orElse(false);
        return FormModelStatusDto.builder()
                .enabled(modelPort.isEnabled())
                .status(orphaned ? "FAILED" : latest.map(FormModelRun::getStatus).orElse(null))
                .modelVersion(completed.map(FormModelRun::getModelVersion).orElse(null))
                .startedAt(latest.map(FormModelRun::getStartedAt).orElse(null))
                .completedAt(latest.map(FormModelRun::getCompletedAt).orElse(null))
                .rowCount(completed.map(FormModelRun::getRowCount).orElse(null))
                .errorMessage(orphaned ? "Training was interrupted; run it again" : latest.map(FormModelRun::getErrorMessage).orElse(null))
                .trainedAt(completed.map(FormModelRun::getCompletedAt).orElse(null))
                .targets(completed.map(run -> targets(run.getMetrics())).orElse(List.of()))
                .activeJob(activeJob)
                .validation(completed.map(run -> validation(run.getMetrics())).orElse(null))
                .build();
    }

    /** Form history for {@code [from, to)}; defaults to the last year. */
    public FormHistoryDto history(LocalDate from, LocalDate to) {
        LocalDate safeTo = to != null ? to : LocalDate.now(clock).plusDays(1);
        LocalDate safeFrom = from != null ? from : safeTo.minusDays(DEFAULT_HISTORY_DAYS);
        List<ActivityFormScore> rides = repository.findActivityScores(safeFrom, safeTo);
        Map<UUID, String> names = activityRepository.findNamesByIds(rides.stream().map(ActivityFormScore::activityId).toList());
        Comparator<ActivityFormScore> byZ = Comparator.comparing(ActivityFormScore::zScore);
        return FormHistoryDto.builder()
                .from(safeFrom)
                .to(safeTo)
                .days(repository.findDailyScores(safeFrom, safeTo).stream().map(FormScoreService::toDto).toList())
                .best(rides.stream().filter(ride -> ride.formClass() == FormClass.GOOD).sorted(byZ.reversed())
                        .limit(HIGHLIGHT_LIMIT).map(ride -> toSummary(ride, names.get(ride.activityId()))).toList())
                .worst(rides.stream().filter(ride -> ride.formClass() == FormClass.BAD).sorted(byZ)
                        .limit(HIGHLIGHT_LIMIT).map(ride -> toSummary(ride, names.get(ride.activityId()))).toList())
                .build();
    }

    public Optional<ActivityFormDto> activity(UUID activityId) {
        return repository.findActivityScore(activityId).map(score -> {
            Map<UUID, SegmentEffort> efforts = segmentRepository.findEffortsByActivity(activityId).stream()
                    .collect(Collectors.toMap(SegmentEffort::getId, Function.identity(), (left, right) -> left));
            Map<Long, Segment> segments = new HashMap<>();
            List<EffortFormDto> rows = new ArrayList<>();
            for (EffortForm form : repository.findEffortForms(activityId)) {
                SegmentEffort effort = efforts.get(form.effortId());
                Segment segment = segments.computeIfAbsent(form.segmentId(),
                        id -> segmentRepository.findSegment(id).orElse(null));
                rows.add(toDto(form, effort, segment));
            }
            rows.sort(Comparator.comparing((EffortFormDto row) -> row.getPowerDeltaPct() != null
                    ? row.getPowerDeltaPct() : row.getSpeedDeltaPct() != null ? row.getSpeedDeltaPct() : Double.NEGATIVE_INFINITY)
                    .reversed());
            Map<UUID, String> names = activityRepository.findNamesByIds(List.of(activityId));
            return ActivityFormDto.builder()
                    .summary(toSummary(score, names.get(activityId)))
                    .modelVersion(repository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)
                            .map(FormModelRun::getModelVersion).orElse(null))
                    .efforts(rows)
                    .build();
        });
    }

    static EffortFormDto toDto(EffortForm form, SegmentEffort effort, Segment segment) {
        // the same duration the model's expectation uses (FormSampleBuilder): moving time, elapsed when it is missing
        Integer duration = effort == null ? null
                : effort.getMovingTimeSec() != null && effort.getMovingTimeSec() > 0 ? effort.getMovingTimeSec()
                : effort.getElapsedTimeSec();
        Double actualSpeed = effort != null && effort.getDistanceM() != null && duration != null && duration > 0
                ? effort.getDistanceM().doubleValue() / duration * 3.6 : null;
        return EffortFormDto.builder()
                .effortId(form.effortId())
                .segmentId(form.segmentId())
                .segmentName(segment != null ? segment.getName() : null)
                .elapsedTimeSec(effort != null ? effort.getElapsedTimeSec() : null)
                .actualSpeedKmh(round(actualSpeed, 1))
                .expectedSpeedKmh(form.expectedSpeedMs() != null ? round(form.expectedSpeedMs() * 3.6, 1) : null)
                .speedDeltaPct(percent(form.speedResidual()))
                .actualPowerW(form.powerResidual() != null && effort != null && effort.getAveragePowerW() != null
                        ? effort.getAveragePowerW().intValue() : null)
                .expectedPowerW(round(form.expectedPowerW(), 0))
                .powerDeltaPct(percent(form.powerResidual()))
                .build();
    }

    private static DailyFormDto toDto(DailyFormScore day) {
        return DailyFormDto.builder()
                .date(day.date())
                .formClass(day.formClass().name())
                .formIndexPct(percent(day.formIndex()))
                .trendPct(percent(day.trend()))
                .deviationPct(percent(day.deviation()))
                .zScore(round(day.zScore(), 2))
                .confidence(round(day.confidence(), 2))
                .activityCount(day.activityCount())
                .effortCount(day.effortCount())
                .afterBreak(day.afterBreak())
                .build();
    }

    private static ActivityFormSummaryDto toSummary(ActivityFormScore score, String name) {
        return ActivityFormSummaryDto.builder()
                .activityId(score.activityId())
                .activityName(name)
                .date(score.date())
                .formClass(score.formClass().name())
                .formIndexPct(percent(score.formIndex()))
                .trendPct(percent(score.trend()))
                .deviationPct(percent(score.deviation()))
                .zScore(round(score.zScore(), 2))
                .confidence(round(score.confidence(), 2))
                .effortCount(score.effortCount())
                .afterBreak(score.afterBreak())
                .build();
    }

    private FormValidationReport validation(Map<String, Object> metrics) {
        Object raw = metrics != null ? metrics.get("validation") : null;
        if (!(raw instanceof Map<?, ?> map) || map.containsKey("error")) {
            return null;
        }
        try {
            return objectMapper.convertValue(map, FormValidationReport.class);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    static List<FormTargetMetricsDto> targets(Map<String, Object> metrics) {
        if (metrics == null || !(metrics.get("targets") instanceof Map<?, ?> targets)) {
            return List.of();
        }
        List<FormTargetMetricsDto> result = new ArrayList<>();
        for (String target : List.of("speed", "power")) {
            if (!(targets.get(target) instanceof Map<?, ?> raw)) {
                continue;
            }
            Map<String, Object> values = (Map<String, Object>) raw;
            String champion = values.get("champion") instanceof String name ? name : null;
            List<FormAlgorithmScoreDto> algorithms = new ArrayList<>();
            if (values.get("algorithms") instanceof Map<?, ?> scores) {
                scores.forEach((name, score) -> {
                    if (score instanceof Map<?, ?> entry) {
                        algorithms.add(FormAlgorithmScoreDto.builder().name(String.valueOf(name))
                                .mae(number(entry.get("mae"))).rows(integer(entry.get("rows"))).build());
                    }
                });
            }
            algorithms.sort(Comparator.comparing(FormAlgorithmScoreDto::getName));
            result.add(FormTargetMetricsDto.builder()
                    .target(target)
                    .champion(champion)
                    .trusted(Boolean.TRUE.equals(values.get("trusted")))
                    .scoredRows(integer(values.get("scoredRows")))
                    .baselineMae(maeOf(algorithms, "baseline"))
                    .championMae(maeOf(algorithms, champion))
                    .algorithms(algorithms)
                    .build());
        }
        return result;
    }

    private static Double maeOf(List<FormAlgorithmScoreDto> algorithms, String name) {
        return algorithms.stream().filter(score -> score.getName().equals(name)).findFirst()
                .map(FormAlgorithmScoreDto::getMae).orElse(null);
    }

    private static Double number(Object value) {
        return value instanceof Number number ? number.doubleValue() : null;
    }

    private static Integer integer(Object value) {
        return value instanceof Number number ? number.intValue() : null;
    }

    /** Log-ratio to percent: 0.0296 -> 3.0. */
    static Double percent(Double logRatio) {
        return logRatio != null ? round((Math.exp(logRatio) - 1) * 100, 1) : null;
    }

    private static Double round(Double value, int decimals) {
        if (value == null || !Double.isFinite(value)) {
            return null;
        }
        double scale = Math.pow(10, decimals);
        return Math.round(value * scale) / scale;
    }
}
