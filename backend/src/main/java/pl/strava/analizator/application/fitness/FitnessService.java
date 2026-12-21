package pl.strava.analizator.application.fitness;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.DurabilityBinDto;
import pl.strava.analizator.application.dto.ForecastDto;
import pl.strava.analizator.application.dto.FormAlgorithmScoreDto;
import pl.strava.analizator.application.dto.HrModelDayDto;
import pl.strava.analizator.application.dto.HrModelHistoryDto;
import pl.strava.analizator.application.dto.HrModelReferenceDto;
import pl.strava.analizator.application.dto.RideCardiacCostDto;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.quality.domain.port.SensorQualityRepository;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;

/**
 * Read side of the heart-rate model: fitness markers over time against a fixed reference (the first
 * {@link #REFERENCE_DAYS} days of the first trusted power-meter period), so long-term progress is not
 * absorbed by a moving norm.
 */
@Service
@RequiredArgsConstructor
public class FitnessService {

    static final int REFERENCE_DAYS = 60;
    static final int MIN_REFERENCE_POINTS = 3;
    static final int DEFAULT_HISTORY_DAYS = 730;

    private final HrModelRepository repository;
    private final FormScoreRepository formScoreRepository;
    private final SensorQualityRepository sensorRepository;
    private final Clock clock;

    public HrModelHistoryDto history(LocalDate from, LocalDate to) {
        LocalDate safeTo = to != null ? to : LocalDate.now(clock).plusDays(1);
        LocalDate safeFrom = from != null ? from : safeTo.minusDays(DEFAULT_HISTORY_DAYS);
        return HrModelHistoryDto.builder()
                .modelVersion(repository.findModelVersion().orElse(null))
                .hrMax(repository.findHrMax().map(value -> round(value, 1)).orElse(null))
                .days(repository.findDays(safeFrom, safeTo).stream().map(FitnessService::toDto).toList())
                .reference(reference().orElse(null))
                .build();
    }

    public Optional<RideCardiacCostDto> ride(UUID activityId) {
        String version = repository.findModelVersion().orElse(null);
        return repository.findRide(activityId).map(cost -> RideCardiacCostDto.builder()
                .activityId(cost.activityId())
                .residualBpm(cost.residualBpm() != null ? round(cost.residualBpm(), 1) : null)
                .durability(cost.durability().stream().map(bin -> DurabilityBinDto.builder()
                        .fromKj(bin.fromKj()).toKj(bin.toKj()).residualBpm(round(bin.residualBpm(), 1))
                        .minutes(round(bin.minutes(), 1)).build()).toList())
                .modelVersion(version)
                .build());
    }

    /** Forecast stored with the latest completed model run; empty before the first run. */
    @SuppressWarnings("unchecked")
    public Optional<ForecastDto> forecast() {
        return formScoreRepository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)
                .map(run -> run.getMetrics() != null ? run.getMetrics().get("forecast") : null)
                .filter(Map.class::isInstance)
                .map(raw -> (Map<String, Object>) raw)
                .filter(raw -> raw.containsKey("algorithms"))
                .map(raw -> {
                    List<FormAlgorithmScoreDto> algorithms = new ArrayList<>();
                    if (raw.get("algorithms") instanceof Map<?, ?> scores) {
                        scores.forEach((name, score) -> {
                            if (score instanceof Map<?, ?> entry) {
                                algorithms.add(FormAlgorithmScoreDto.builder().name(String.valueOf(name))
                                        .mae(entry.get("mae") instanceof Number mae ? mae.doubleValue() : null)
                                        .rows(entry.get("n") instanceof Number n ? n.intValue() : null).build());
                            }
                        });
                    }
                    algorithms.sort(Comparator.comparing(FormAlgorithmScoreDto::getMae,
                            Comparator.nullsLast(Comparator.naturalOrder())));
                    Map<?, ?> next = raw.get("next") instanceof Map<?, ?> map ? map : null;
                    return ForecastDto.builder()
                            .target(String.valueOf(raw.getOrDefault("target", "cardiacCostBpm")))
                            .sessions(raw.get("sessions") instanceof Number n ? n.intValue() : null)
                            .champion(raw.get("champion") instanceof String name ? name : null)
                            .trusted(Boolean.TRUE.equals(raw.get("trusted")))
                            .algorithms(algorithms)
                            .nextDate(next != null && next.get("date") instanceof String date ? LocalDate.parse(date) : null)
                            .nextValue(next != null && next.get("value") instanceof Number value ? value.doubleValue() : null)
                            .build();
                });
    }

    Optional<HrModelReferenceDto> reference() {
        Optional<LocalDate> start = sensorRepository.findPeriods().stream()
                .filter(period -> period.sensor() == SensorType.POWER && period.trust() == SensorTrust.TRUSTED
                        && period.status() == PeriodStatus.ACTIVE)
                .map(SensorPeriod::from).min(Comparator.naturalOrder());
        if (start.isEmpty()) {
            return Optional.empty();
        }
        LocalDate end = start.get().plusDays(REFERENCE_DAYS);
        List<HrModelDay> days = repository.findDays(start.get(), end).stream().filter(HrModelDay::reliable).toList();
        if (days.size() < MIN_REFERENCE_POINTS) {
            return Optional.empty();
        }
        return Optional.of(HrModelReferenceDto.builder()
                .from(start.get())
                .to(end.minusDays(1))
                .days(days.size())
                .powerAt80HrMax(mean(days, HrModelDay::pAt80HrMax))
                .hrAt200(mean(days, HrModelDay::hrAt200))
                .tauSec(mean(days, HrModelDay::tau))
                .build());
    }

    private static Double mean(List<HrModelDay> days, Function<HrModelDay, Double> value) {
        double[] values = days.stream().map(value).filter(Objects::nonNull).mapToDouble(Double::doubleValue).toArray();
        return values.length == 0 ? null : round(Arrays.stream(values).average().orElse(0), 1);
    }

    private static HrModelDayDto toDto(HrModelDay day) {
        return HrModelDayDto.builder()
                .date(day.date())
                .tauSec(day.tau())
                .r2(round(day.r2(), 3))
                .rides(day.rides())
                .trustWeight(day.trustWeight())
                .hrAt150(day.hrAt150())
                .hrAt200(day.hrAt200())
                .hrAt250(day.hrAt250())
                .powerLt1(day.pLt1())
                .powerLt2(day.pLt2())
                .powerAt80HrMax(day.pAt80HrMax())
                .powerAt90HrMax(day.pAt90HrMax())
                .reliable(day.reliable())
                .build();
    }

    private static Double round(Double value, int digits) {
        if (value == null || !Double.isFinite(value)) {
            return null;
        }
        double scale = Math.pow(10, digits);
        return Math.round(value * scale) / scale;
    }
}
