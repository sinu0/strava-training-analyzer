package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.ProgressionLevelDto;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;

/** Threshold, VO2 and long-endurance work of the last three weeks against the three weeks before. */
@Service
@RequiredArgsConstructor
public class ProgressionLevelService {

    private final Clock clock;
    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository activityMetricRepository;

    public List<ProgressionLevelDto> getProgressionLevels() {
        LocalDate today = LocalDate.now(clock);
        OffsetDateTime from = today.minusDays(42).atStartOfDay(clock.getZone()).toOffsetDateTime();
        OffsetDateTime to = today.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
        List<ActivityCoreView> activities = activityReadRepository.findCoresBetween(from, to).stream()
                .filter(activity -> activity.getStartedAt() != null && activity.isCycling())
                .filter(activity -> activity.getMovingTimeSec() != null && activity.getMovingTimeSec() >= 30 * 60)
                .toList();

        if (activities.isEmpty()) {
            return List.of(
                    emptyProgression("THRESHOLD", "Próg", BigDecimal.valueOf(70)),
                    emptyProgression("VO2", "VO2", BigDecimal.valueOf(28)),
                    emptyProgression("LONG_ENDURANCE", "Długi tlen", BigDecimal.valueOf(180))
            );
        }

        List<UUID> activityIds = activities.stream().map(ActivityCoreView::getId).toList();
        Map<UUID, BigDecimal> intensityFactors = activityMetricRepository.findNumericValues(activityIds, "intensity_factor");
        Map<UUID, BigDecimal> decouplingValues = activityMetricRepository.findNumericValues(activityIds, "aerobic_decoupling");
        LocalDate currentBlockStart = today.minusDays(20);
        LocalDate previousBlockStart = today.minusDays(41);
        LocalDate previousBlockEnd = today.minusDays(21);

        return List.of(
                buildProgressionLevel(
                        "THRESHOLD",
                        "Próg",
                        BigDecimal.valueOf(70),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, currentBlockStart, today, "THRESHOLD"),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, previousBlockStart, previousBlockEnd, "THRESHOLD")),
                buildProgressionLevel(
                        "VO2",
                        "VO2",
                        BigDecimal.valueOf(28),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, currentBlockStart, today, "VO2"),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, previousBlockStart, previousBlockEnd, "VO2")),
                buildProgressionLevel(
                        "LONG_ENDURANCE",
                        "Długi tlen",
                        BigDecimal.valueOf(180),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, currentBlockStart, today, "LONG_ENDURANCE"),
                        sumSystemLoad(activities, intensityFactors, decouplingValues, previousBlockStart, previousBlockEnd, "LONG_ENDURANCE"))
        );
    }

    private ProgressionLevelDto emptyProgression(String system, String label, BigDecimal targetLoad) {
        return ProgressionLevelDto.builder()
                .system(system)
                .label(label)
                .level(0)
                .currentLoad(BigDecimal.ZERO)
                .previousLoad(BigDecimal.ZERO)
                .targetLoad(targetLoad)
                .trend("NO_DATA")
                .description("Brakuje spójnych danych, żeby ocenić progres tego systemu.")
                .nextRecommendation("Zbierz jeszcze 2-3 trafione jednostki, zanim ocenimy trend.")
                .build();
    }

    private ProgressionLevelDto buildProgressionLevel(
            String system,
            String label,
            BigDecimal targetLoad,
            BigDecimal currentLoad,
            BigDecimal previousLoad) {
        String trend = progressionTrend(currentLoad, previousLoad);
        return ProgressionLevelDto.builder()
                .system(system)
                .label(label)
                .level(calculateProgressionLevel(system, currentLoad))
                .currentLoad(currentLoad)
                .previousLoad(previousLoad)
                .targetLoad(targetLoad)
                .trend(trend)
                .description(progressionDescription(system, trend, currentLoad, targetLoad))
                .nextRecommendation(progressionRecommendation(system, currentLoad, targetLoad, trend))
                .build();
    }

    private BigDecimal sumSystemLoad(
            List<ActivityCoreView> activities,
            Map<UUID, BigDecimal> intensityFactors,
            Map<UUID, BigDecimal> decouplingValues,
            LocalDate from,
            LocalDate to,
            String system) {
        return activities.stream()
                .filter(activity -> {
                    LocalDate date = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
                    return !date.isBefore(from) && !date.isAfter(to);
                })
                .map(activity -> progressionLoadFor(activity, intensityFactors.get(activity.getId()), decouplingValues.get(activity.getId()), system))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(1, RoundingMode.HALF_UP);
    }

    private BigDecimal progressionLoadFor(ActivityCoreView activity, BigDecimal intensityFactor, BigDecimal decoupling, String system) {
        if (activity.getMovingTimeSec() == null) {
            return BigDecimal.ZERO;
        }

        int durationMin = activity.getMovingTimeSec() / 60;
        // IF from Strava-estimated power is a guess: it made easy rides threshold sessions (as TrainingStateService)
        double intensity = intensityFactor != null && Boolean.TRUE.equals(activity.getDeviceWatts())
                ? intensityFactor.doubleValue() : 0.0;
        return switch (system) {
            case "THRESHOLD" -> isThresholdSession(durationMin, intensity)
                    ? BigDecimal.valueOf(durationMin * Math.max(0.8, Math.min(1.2, intensity / 0.95)))
                    : BigDecimal.ZERO;
            case "VO2" -> isVo2Session(durationMin, intensity)
                    ? BigDecimal.valueOf(durationMin * Math.max(0.3, (intensity - 1.0) * 4.5))
                    : BigDecimal.ZERO;
            case "LONG_ENDURANCE" -> isLongEnduranceSession(durationMin, intensity)
                    ? BigDecimal.valueOf(durationMin * longEnduranceQualityFactor(decoupling))
                    : BigDecimal.ZERO;
            default -> BigDecimal.ZERO;
        };
    }

    private boolean isThresholdSession(int durationMin, double intensityFactor) {
        return durationMin >= 35 && durationMin <= 120 && intensityFactor >= 0.90 && intensityFactor <= 1.03;
    }

    private boolean isVo2Session(int durationMin, double intensityFactor) {
        return durationMin >= 30 && durationMin <= 90 && intensityFactor >= 1.03;
    }

    private boolean isLongEnduranceSession(int durationMin, double intensityFactor) {
        return durationMin >= 120 && intensityFactor >= 0.55 && intensityFactor <= 0.80;
    }

    private double longEnduranceQualityFactor(BigDecimal decoupling) {
        if (decoupling == null) {
            return 1.0;
        }
        double value = decoupling.doubleValue();
        if (value <= 5.0) {
            return 1.05;
        }
        if (value >= 8.0) {
            return 0.90;
        }
        return 1.0;
    }

    private String progressionTrend(BigDecimal currentLoad, BigDecimal previousLoad) {
        if (currentLoad.compareTo(BigDecimal.ZERO) == 0 && previousLoad.compareTo(BigDecimal.ZERO) == 0) {
            return "NO_DATA";
        }
        if (previousLoad.compareTo(BigDecimal.ZERO) == 0) {
            return "UP";
        }
        BigDecimal ratio = currentLoad.subtract(previousLoad)
                .divide(previousLoad, 4, RoundingMode.HALF_UP);
        if (ratio.compareTo(BigDecimal.valueOf(0.10)) >= 0) {
            return "UP";
        }
        if (ratio.compareTo(BigDecimal.valueOf(-0.10)) <= 0) {
            return "DOWN";
        }
        return "STABLE";
    }

    private int calculateProgressionLevel(String system, BigDecimal currentLoad) {
        double load = currentLoad.doubleValue();
        double step = switch (system) {
            case "THRESHOLD" -> 14.0;
            case "VO2" -> 6.0;
            case "LONG_ENDURANCE" -> 36.0;
            default -> 10.0;
        };
        return Math.max(0, Math.min(10, (int) Math.round(load / step)));
    }

    private String progressionDescription(String system, String trend, BigDecimal currentLoad, BigDecimal targetLoad) {
        String base = switch (system) {
            case "THRESHOLD" -> "Próg";
            case "VO2" -> "VO2";
            case "LONG_ENDURANCE" -> "Długi tlen";
            default -> "System";
        };
        if ("NO_DATA".equals(trend)) {
            return base + " nie ma jeszcze dość danych, żeby ocenić stabilny trend.";
        }
        if ("UP".equals(trend)) {
            return "%s rośnie — bieżący blok niesie więcej trafionej pracy niż poprzedni.".formatted(base);
        }
        if ("DOWN".equals(trend)) {
            return "%s spadł względem poprzedniego bloku i warto pilnować brakującego bodźca.".formatted(base);
        }
        if (currentLoad.compareTo(targetLoad.multiply(BigDecimal.valueOf(0.9))) >= 0) {
            return "%s jest stabilny i blisko dawki docelowej dla aktualnego bloku.".formatted(base);
        }
        return "%s jest stabilny, ale nadal poniżej dawki, która zwykle daje mocniejszy efekt treningowy.".formatted(base);
    }

    private String progressionRecommendation(String system, BigDecimal currentLoad, BigDecimal targetLoad, String trend) {
        if (currentLoad.compareTo(targetLoad) >= 0 && !"DOWN".equals(trend)) {
            return switch (system) {
                case "THRESHOLD" -> "Broń jednego mocnego bodźca progowego i nie dokładaj drugiego na siłę.";
                case "VO2" -> "Utrzymaj jedną sesję VO2 i pilnuj świeżości przed kolejnym akcentem.";
                case "LONG_ENDURANCE" -> "Trzymaj regularny długi tlen i pilnuj fuelingu w końcówce.";
                default -> "Utrzymaj obecną strukturę pracy.";
            };
        }
        return switch (system) {
            case "THRESHOLD" -> "Dodaj lub obroń jedną jakościową sesję progową w najbliższych 7 dniach.";
            case "VO2" -> "Jeśli świeżość pozwoli, dołóż krótki akcent VO2 zamiast kolejnego neutralnego tempa.";
            case "LONG_ENDURANCE" -> "Przyda się kolejny długi tlen, najlepiej z równym tempem i dobrym fuelingiem.";
            default -> "Dołóż brakujący bodziec w kolejnym mikrocyklu.";
        };
    }
}
