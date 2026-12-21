package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.DurabilityInsightDto;
import pl.strava.analizator.application.dto.DurabilityWorkoutDto;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;

/** Fatigue resistance: decoupling and power fade of the latest long rides with a power meter. */
@Service
@RequiredArgsConstructor
public class DurabilityService {

    private final Clock clock;
    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository activityMetricRepository;

    public DurabilityInsightDto getDurabilityInsights() {
        OffsetDateTime from = OffsetDateTime.now(ZoneOffset.UTC).minusDays(90);
        OffsetDateTime to = OffsetDateTime.now(ZoneOffset.UTC);
        List<ActivityCoreView> activities = activityReadRepository.findCoresBetween(from, to).stream()
                .filter(activity -> activity.getStartedAt() != null)
                .filter(activity -> activity.isCycling() && Boolean.TRUE.equals(activity.getDeviceWatts()))
                .filter(activity -> activity.getMovingTimeSec() != null && activity.getMovingTimeSec() >= 45 * 60)
                .sorted(Comparator.comparing(ActivityCoreView::getStartedAt).reversed())
                .limit(6)
                .toList();

        if (activities.isEmpty()) {
            return DurabilityInsightDto.builder()
                    .trend("NO_DATA")
                    .label("Brak danych")
                    .description("Potrzeba kilku dłuższych jazd z mocą i tętnem, żeby ocenić odporność na zmęczenie.")
                    .workouts(List.of())
                    .build();
        }

        List<UUID> activityIds = activities.stream().map(ActivityCoreView::getId).toList();
        Map<UUID, BigDecimal> tssByActivity = activityMetricRepository.findNumericValues(activityIds, MetricNames.TSS);
        Map<UUID, BigDecimal> decouplingByActivity = activityMetricRepository.findNumericValues(activityIds, "aerobic_decoupling");
        Map<UUID, BigDecimal> powerFadeByActivity = activityMetricRepository.findNumericValues(activityIds, "power_fade");

        List<DurabilityWorkoutDto> workouts = activities.stream()
                .map(activity -> toDurabilityWorkout(activity, tssByActivity, decouplingByActivity, powerFadeByActivity))
                .toList();

        BigDecimal avgDecoupling = average(workouts.stream()
                .map(DurabilityWorkoutDto::getAerobicDecoupling)
                .filter(value -> value != null)
                .toList());
        BigDecimal avgPowerFade = average(workouts.stream()
                .map(DurabilityWorkoutDto::getPowerFade)
                .filter(value -> value != null)
                .toList());
        Integer avgDurabilityScore = workouts.stream()
                .map(DurabilityWorkoutDto::getDurabilityScore)
                .filter(score -> score != null)
                .mapToInt(Integer::intValue)
                .average()
                .stream().mapToObj(avg -> (int) Math.round(avg)).findFirst().orElse(null);

        String trend = classifyDurabilityTrend(avgDurabilityScore, avgDecoupling, avgPowerFade);
        return DurabilityInsightDto.builder()
                .trend(trend)
                .label(durabilityLabel(trend))
                .description(durabilityDescription(trend, avgDecoupling, avgPowerFade))
                .avgAerobicDecoupling(avgDecoupling)
                .avgPowerFade(avgPowerFade)
                .avgDurabilityScore(avgDurabilityScore)
                .workouts(workouts)
                .build();
    }

    private DurabilityWorkoutDto toDurabilityWorkout(
            ActivityCoreView activity,
            Map<UUID, BigDecimal> tssByActivity,
            Map<UUID, BigDecimal> decouplingByActivity,
            Map<UUID, BigDecimal> powerFadeByActivity) {
        BigDecimal decoupling = decouplingByActivity.get(activity.getId());
        BigDecimal powerFade = powerFadeByActivity.get(activity.getId());
        return DurabilityWorkoutDto.builder()
                .activityId(activity.getId())
                .date(activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                .name(activity.getName())
                .durationMin(activity.getMovingTimeSec() / 60)
                .tss(tssByActivity.get(activity.getId()))
                .aerobicDecoupling(decoupling)
                .powerFade(powerFade)
                .durabilityScore(calculateDurabilityScore(decoupling, powerFade))
                .build();
    }

    /** Null when neither decoupling nor power fade is known: no data is not a perfect score. */
    private Integer calculateDurabilityScore(BigDecimal decoupling, BigDecimal powerFade) {
        if (decoupling == null && powerFade == null) {
            return null;
        }
        double penalty = Math.max(0.0, decoupling != null ? decoupling.doubleValue() : 0.0) * 4.0
                + Math.max(0.0, powerFade != null ? powerFade.doubleValue() : 0.0) * 3.0;
        return Math.max(0, (int) Math.round(100 - penalty));
    }

    private BigDecimal average(List<BigDecimal> values) {
        if (values.isEmpty()) {
            return null;
        }
        BigDecimal sum = values.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(values.size()), 2, RoundingMode.HALF_UP);
    }

    private String classifyDurabilityTrend(Integer avgDurabilityScore, BigDecimal avgDecoupling, BigDecimal avgPowerFade) {
        if (avgDurabilityScore == null) {
            return "NO_DATA";
        }
        // an unknown average neither confirms nor refutes its threshold; the score already comes from the known one
        if (avgDurabilityScore >= 75
                && (avgDecoupling == null || avgDecoupling.compareTo(BigDecimal.valueOf(5)) < 0)
                && (avgPowerFade == null || avgPowerFade.compareTo(BigDecimal.valueOf(4)) < 0)) {
            return "STABLE";
        }
        if (avgDurabilityScore < 55
                || (avgDecoupling != null && avgDecoupling.compareTo(BigDecimal.valueOf(8)) >= 0)
                || (avgPowerFade != null && avgPowerFade.compareTo(BigDecimal.valueOf(6)) >= 0)) {
            return "FADE_RISK";
        }
        return "BUILDING";
    }

    private String durabilityLabel(String trend) {
        return switch (trend) {
            case "STABLE" -> "Trzymasz końcówkę";
            case "FADE_RISK" -> "Końcówka siada";
            case "BUILDING" -> "Odporność rośnie";
            default -> "Brak danych";
        };
    }

    private String durabilityDescription(String trend, BigDecimal avgDecoupling, BigDecimal avgPowerFade) {
        String summary = switch (trend) {
            case "STABLE" -> "Średni drift i fade są niskie, więc długi tlen i końcówki sesji wyglądają stabilnie.";
            case "FADE_RISK" -> "W końcówce pracy widać wyraźny drift albo spadek mocy — warto pilnować fuelingu i trwałości tempa.";
            case "BUILDING" -> "Odporność jest jeszcze w budowie, ale bez mocnych czerwonych flag; dobry moment na kontrolowane długie tleny.";
            default -> "Brakuje dłuższych sesji z wiarygodnymi danymi, żeby ocenić odporność na zmęczenie.";
        };
        if (avgDecoupling == null && avgPowerFade == null) {
            return summary;
        }
        return summary + String.format(" Średnio decoupling %s, power fade %s.",
                formatPercent(avgDecoupling), formatPercent(avgPowerFade));
    }

    private String formatPercent(BigDecimal value) {
        return value == null ? "brak danych" : value.setScale(1, RoundingMode.HALF_UP) + "%";
    }
}
