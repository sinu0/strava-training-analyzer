package pl.strava.analizator.health.application;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.health.application.dto.HealthMetricsRequest;

import pl.strava.analizator.domain.model.DataAvailability;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.vo.DateRange;

@Service
@RequiredArgsConstructor
public class HealthService {

    private final java.time.Clock clock;

    private final DailySummaryRepository dailySummaryRepository;

    public void updateHealthMetrics(HealthMetricsRequest body) {
        LocalDate today = LocalDate.now(clock);
        DailySummary existing = dailySummaryRepository.findByDate(today).orElse(null);
        DailySummary.DailySummaryBuilder builder = existing != null
                ? existing.toBuilder()
                : DailySummary.builder().date(today); // id generated on insert

        if (body.getHrvRmssd() != null) builder.hrvRmssd(body.getHrvRmssd());
        if (body.getRestingHrBpm() != null) builder.restingHrBpm(body.getRestingHrBpm());
        if (body.getSleepScore() != null) builder.sleepScore(body.getSleepScore());
        if (body.getBodyBattery() != null) builder.bodyBattery(body.getBodyBattery());
        if (body.getStressAvg() != null) builder.stressAvg(body.getStressAvg());
        if (body.getSleepDurationSeconds() != null) builder.sleepDurationSeconds(body.getSleepDurationSeconds());
        builder.healthMetricsUpdatedAt(Instant.now());
        dailySummaryRepository.save(builder.build());
    }

    public HealthOverview getOverview(LocalDate from, LocalDate to) {
        List<DailySummary> data = dailySummaryRepository.findByDateRange(DateRange.of(from, to));

        DailySummary latest = data.stream()
                .max(Comparator.comparing(DailySummary::getDate))
                .orElse(null);

        HrvTrend hrvTrend = calculateHrvTrend(data);
        SleepTrend sleepTrend = calculateSleepTrend(data);
        StressTrend stressTrend = calculateStressTrend(data);
        RestingHrTrend restingHrTrend = calculateRestingHrTrend(data);

        return new HealthOverview(latest, hrvTrend, sleepTrend, stressTrend, restingHrTrend);
    }

    public List<HealthDay> getHealthTimeline(LocalDate from, LocalDate to) {
        List<DailySummary> data = dailySummaryRepository.findByDateRange(DateRange.of(from, to));
        return data.stream()
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(this::toHealthDay)
                .toList();
    }

    public RecoveryStatus getRecoveryStatus(LocalDate date) {
        LocalDate from = date.minusDays(7);
        List<DailySummary> data = dailySummaryRepository.findByDateRange(DateRange.of(from, date));

        // a row holding only the morning check-in has no device measure: counted, it made a flat score 50 look AVAILABLE
        List<DailySummary> healthData = data.stream()
                .filter(DailySummary::hasDeviceMeasure)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .toList();

        if (healthData.isEmpty()) {
            return new RecoveryStatus(null, DataAvailability.UNKNOWN, Lang.of("brak danych", "no data"), Lang.of("Brak danych zdrowotnych.", "No health data."), List.of());
        }

        DailySummary latest = healthData.getLast();
        List<String> alerts = detectAlerts(healthData, latest);
        Integer score = calculateRecoveryScore(healthData, latest);
        if (score == null) {
            // a measure with nothing to score it against (one resting-HR day, HRV without a baseline) is no 50
            return new RecoveryStatus(null, DataAvailability.PARTIAL, Lang.of("za mało danych", "not enough data"),
                    Lang.of("Za mało pomiarów do oceny regeneracji: potrzeba kilku dni tętna spoczynkowego lub HRV.", "Not enough measurements to rate recovery: a few days of resting heart rate or HRV are needed."), alerts);
        }
        String level = recoveryLevel(score);
        String description = recoveryDescription(score, latest);

        // days-old device data must not drive today's coach as if it were this morning's
        boolean fresh = !latest.getDate().isBefore(date.minusDays(1));
        DataAvailability availability = healthData.size() >= 3 && fresh ? DataAvailability.AVAILABLE : DataAvailability.PARTIAL;
        return new RecoveryStatus(score, availability, level, description, alerts);
    }

    // --- Trend calculations ---

    private HrvTrend calculateHrvTrend(List<DailySummary> data) {
        List<BigDecimal> values = data.stream()
                .filter(d -> d.getHrvRmssd() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getHrvRmssd)
                .toList();

        if (values.isEmpty()) {
            return new HrvTrend(null, null, null, null);
        }

        BigDecimal current = values.getLast();
        BigDecimal avg = average(values);
        BigDecimal sevenDayAvg = average(
                values.size() > 7 ? values.subList(values.size() - 7, values.size()) : values);
        Direction direction = values.size() >= 3
                ? trendDirection(values.subList(Math.max(0, values.size() - 7), values.size()))
                : Direction.FLAT;

        return new HrvTrend(current, avg, sevenDayAvg, direction.name());
    }

    private SleepTrend calculateSleepTrend(List<DailySummary> data) {
        List<Short> scores = data.stream()
                .filter(d -> d.getSleepScore() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getSleepScore)
                .toList();

        List<Integer> durations = data.stream()
                .filter(d -> d.getSleepDurationSeconds() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getSleepDurationSeconds)
                .toList();

        Short latestScore = scores.isEmpty() ? null : scores.getLast();
        BigDecimal avgScore = scores.isEmpty() ? null
                : BigDecimal.valueOf(scores.stream().mapToInt(Short::intValue).average().orElse(0))
                        .setScale(1, RoundingMode.HALF_UP);
        Integer avgDuration = durations.isEmpty() ? null
                : (int) durations.stream().mapToInt(Integer::intValue).average().orElse(0);

        return new SleepTrend(latestScore, avgScore, avgDuration);
    }

    private StressTrend calculateStressTrend(List<DailySummary> data) {
        List<Short> values = data.stream()
                .filter(d -> d.getStressAvg() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getStressAvg)
                .toList();

        Short current = values.isEmpty() ? null : values.getLast();
        BigDecimal avg = values.isEmpty() ? null
                : BigDecimal.valueOf(values.stream().mapToInt(Short::intValue).average().orElse(0))
                        .setScale(1, RoundingMode.HALF_UP);

        return new StressTrend(current, avg);
    }

    private RestingHrTrend calculateRestingHrTrend(List<DailySummary> data) {
        List<Short> values = data.stream()
                .filter(d -> d.getRestingHrBpm() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getRestingHrBpm)
                .toList();

        Short current = values.isEmpty() ? null : values.getLast();
        BigDecimal avg = values.isEmpty() ? null
                : BigDecimal.valueOf(values.stream().mapToInt(Short::intValue).average().orElse(0))
                        .setScale(1, RoundingMode.HALF_UP);
        Direction direction = values.size() >= 3
                ? trendDirection(values.stream().map(BigDecimal::valueOf).toList()
                        .subList(Math.max(0, values.size() - 7), values.size()))
                : Direction.FLAT;

        return new RestingHrTrend(current, avg, direction.name());
    }

    // --- Recovery score ---

    /** Null when no measure of the latest day can be scored. Baselines are the days before it, at least three. */
    private Integer calculateRecoveryScore(List<DailySummary> healthData, DailySummary latest) {
        int score = 50;
        boolean scored = false;

        List<BigDecimal> priorHrv = before(healthData, latest).stream().map(DailySummary::getHrvRmssd).filter(java.util.Objects::nonNull).toList();
        if (latest.getHrvRmssd() != null && priorHrv.size() >= MIN_BASELINE_DAYS) {
            double ratio = latest.getHrvRmssd().doubleValue() / average(priorHrv).doubleValue();
            score += (int) Math.min(25, Math.max(-25, (ratio - 1.0) * 50));
            scored = true;
        }

        // an elevated morning resting HR is the strain sign (Buchheit 2014); the Fenix 5 has no HRV
        List<Short> priorRhr = before(healthData, latest).stream().map(DailySummary::getRestingHrBpm)
                .filter(v -> v != null && v > 0).toList();
        if (latest.getRestingHrBpm() != null && latest.getRestingHrBpm() > 0 && priorRhr.size() >= MIN_BASELINE_DAYS) {
            double delta = latest.getRestingHrBpm() - priorRhr.stream().mapToInt(Short::intValue).average().orElseThrow();
            score += delta >= 5 ? -15 : delta >= 3 ? -7 : delta <= -3 ? 5 : 0;
            scored = true;
        }
        scored |= latest.getSleepScore() != null || latest.getStressAvg() != null || latest.getBodyBattery() != null;
        if (!scored) return null;

        if (latest.getSleepScore() != null) {
            int sleepPts = latest.getSleepScore() >= 80 ? 15
                    : latest.getSleepScore() >= 60 ? 10
                    : latest.getSleepScore() >= 40 ? 5
                    : 0;
            score += sleepPts - 7;
        }

        if (latest.getStressAvg() != null) {
            int stressPts = latest.getStressAvg() <= 25 ? 10
                    : latest.getStressAvg() <= 40 ? 5
                    : latest.getStressAvg() <= 60 ? 0
                    : latest.getStressAvg() <= 75 ? -5
                    : -10;
            score += stressPts;
        }

        if (latest.getBodyBattery() != null) {
            int bbPts = latest.getBodyBattery() >= 75 ? 10
                    : latest.getBodyBattery() >= 50 ? 5
                    : latest.getBodyBattery() >= 25 ? 0
                    : -5;
            score += bbPts;
        }

        return Math.max(0, Math.min(100, score));
    }

    private String recoveryLevel(int score) {
        if (score >= 80) return Lang.of("pełna regeneracja", "full recovery");
        if (score >= 60) return Lang.of("dobra regeneracja", "good recovery");
        if (score >= 40) return Lang.of("umiarkowane zmęczenie", "moderate fatigue");
        if (score >= 20) return Lang.of("duże zmęczenie", "high fatigue");
        return Lang.of("wyczerpanie", "exhaustion");
    }

    private String recoveryDescription(int score, DailySummary latest) {
        StringBuilder sb = new StringBuilder();
        if (score >= 80) {
            sb.append(Lang.of("Organizm w pełni zregenerowany. ", "Fully recovered. "));
        } else if (score >= 60) {
            sb.append(Lang.of("Dobry poziom regeneracji. ", "Good recovery. "));
        } else if (score >= 40) {
            sb.append(Lang.of("Umiarkowane zmęczenie — rozważ lżejszy trening. ", "Moderate fatigue — consider an easier workout. "));
        } else {
            sb.append(Lang.of("Wysoki poziom zmęczenia — zalecany odpoczynek. ", "High fatigue — rest is recommended. "));
        }

        if (latest.getHrvRmssd() != null) {
            sb.append(String.format(Lang.locale(), "HRV: %.1f ms. ", latest.getHrvRmssd()));
        }
        if (latest.getSleepScore() != null) {
            sb.append(String.format(Lang.locale(), Lang.of("Sen: %d/100. ", "Sleep: %d/100. "), latest.getSleepScore()));
        }

        return sb.toString().trim();
    }

    private static final int MIN_BASELINE_DAYS = 3;

    private static List<DailySummary> before(List<DailySummary> data, DailySummary latest) {
        return data.stream().filter(d -> d.getDate().isBefore(latest.getDate())).toList();
    }

    List<String> detectAlerts(List<DailySummary> data, DailySummary latest) {
        List<String> alerts = new ArrayList<>();

        List<BigDecimal> hrvValues = data.stream()
                .filter(d -> d.getHrvRmssd() != null)
                .sorted(Comparator.comparing(DailySummary::getDate))
                .map(DailySummary::getHrvRmssd)
                .toList();
        if (hrvValues.size() > MIN_BASELINE_DAYS && latest.getHrvRmssd() != null) {
            // the week before this morning: averaging today in loosened the threshold
            BigDecimal avg = average(hrvValues.subList(0, hrvValues.size() - 1));
            if (latest.getHrvRmssd().compareTo(avg.multiply(BigDecimal.valueOf(0.8))) < 0) {
                alerts.add(Lang.of("HRV poniżej 80% średniej tygodniowej — możliwe przetrenowanie", "HRV below 80% of the weekly average — possible overtraining"));
            }
        }

        if (latest.getStressAvg() != null && latest.getStressAvg() > 60) {
            alerts.add(Lang.of("Wysoki poziom stresu (", "High stress (") + latest.getStressAvg() + Lang.of(") — rozważ relaksację", ") — consider winding down"));
        }

        if (latest.getSleepScore() != null && latest.getSleepScore() < 50) {
            alerts.add(Lang.of("Niska jakość snu (", "Poor sleep (") + latest.getSleepScore() + Lang.of("/100) — wpływa na regenerację", "/100) — this affects recovery"));
        }

        if (latest.getBodyBattery() != null && latest.getBodyBattery() < 25) {
            alerts.add(Lang.of("Niski Body Battery (", "Low Body Battery (") + latest.getBodyBattery() + Lang.of(") — organizm wymaga odpoczynku", ") — your body needs rest"));
        }

        return alerts;
    }

    // --- Helpers ---

    private HealthDay toHealthDay(DailySummary d) {
        return new HealthDay(
                d.getDate(),
                d.getRestingHrBpm(),
                d.getHrvRmssd(),
                d.getSleepScore(),
                d.getSleepDurationSeconds(),
                d.getDeepSleepSeconds(),
                d.getLightSleepSeconds(),
                d.getRemSleepSeconds(),
                d.getAwakeSleepSeconds(),
                d.getBodyBattery(),
                d.getStressAvg(),
                d.getSteps(),
                d.getActiveCalories());
    }

    private BigDecimal average(List<BigDecimal> values) {
        return values.stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(values.size()), 2, RoundingMode.HALF_UP);
    }

    private Direction trendDirection(List<BigDecimal> values) {
        if (values.size() < 3) return Direction.FLAT;
        BigDecimal firstHalf = average(values.subList(0, values.size() / 2));
        BigDecimal secondHalf = average(values.subList(values.size() / 2, values.size()));
        double changePct = secondHalf.subtract(firstHalf).doubleValue() / firstHalf.doubleValue() * 100;
        if (changePct > 5) return Direction.RISING;
        if (changePct < -5) return Direction.FALLING;
        return Direction.FLAT;
    }

    // --- Records ---

    public record HealthOverview(
            DailySummary latest,
            HrvTrend hrvTrend,
            SleepTrend sleepTrend,
            StressTrend stressTrend,
            RestingHrTrend restingHrTrend) {}

    private enum Direction { RISING, FALLING, FLAT }

    /** {@code directionCode}: RISING, FALLING or FLAT (null without data). */
    public record HrvTrend(BigDecimal current, BigDecimal periodAvg, BigDecimal sevenDayAvg, String directionCode) {}

    public record SleepTrend(Short latestScore, BigDecimal avgScore, Integer avgDurationSeconds) {}

    public record StressTrend(Short current, BigDecimal avg) {}

    public record RestingHrTrend(Short current, BigDecimal avg, String directionCode) {}

    public record HealthDay(
            LocalDate date,
            Short restingHrBpm,
            BigDecimal hrvRmssd,
            Short sleepScore,
            Integer sleepDurationSeconds,
            Integer deepSleepSeconds,
            Integer lightSleepSeconds,
            Integer remSleepSeconds,
            Integer awakeSleepSeconds,
            Short bodyBattery,
            Short stressAvg,
            Integer steps,
            Integer activeCalories) {}

    public record RecoveryStatus(Integer score, DataAvailability availability, String level, String description, List<String> alerts) {}
}
