package pl.strava.analizator.weight.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.weight.application.dto.AddWeightRequest;
import pl.strava.analizator.weight.application.dto.SetWeightGoalRequest;
import pl.strava.analizator.weight.application.dto.WeightGoalDto;
import pl.strava.analizator.weight.application.dto.WeightOverviewDto;
import pl.strava.analizator.weight.application.dto.WeightRecordDto;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.weight.domain.WeightGoal;
import pl.strava.analizator.weight.domain.WeightRecord;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.weight.domain.port.WeightRepository;

@Service
@RequiredArgsConstructor
public class WeightService {

    private final java.time.Clock clock;

    private static final BigDecimal KCAL_PER_KG_FAT = new BigDecimal("7700");
    private static final BigDecimal SEVEN = new BigDecimal("7");

    private final WeightRepository weightRepository;
    private final AthleteProfileRepository profileRepository;
    private final ActivityReadRepository activityReadRepository;

    /**
     * Weekly change as the least-squares slope of the last 28 days of entries; null under two entries or a span
     * under a week. Two entries a day apart turned a water swing of 0.8 kg into +5.6 kg a week.
     */
    static BigDecimal weeklyTrend(List<WeightRecord> history) {
        if (history.isEmpty()) return null;
        LocalDate newest = history.get(history.size() - 1).getRecordedDate();
        List<WeightRecord> recent = history.stream()
                .filter(r -> !r.getRecordedDate().isBefore(newest.minusDays(27))).toList();
        if (recent.size() < 2 || ChronoUnit.DAYS.between(recent.get(0).getRecordedDate(), newest) < 7) return null;
        double meanX = recent.stream().mapToLong(r -> r.getRecordedDate().toEpochDay()).average().orElseThrow();
        double meanY = recent.stream().mapToDouble(r -> r.getWeightKg().doubleValue()).average().orElseThrow();
        double sxy = 0;
        double sxx = 0;
        for (WeightRecord r : recent) {
            double dx = r.getRecordedDate().toEpochDay() - meanX;
            sxy += dx * (r.getWeightKg().doubleValue() - meanY);
            sxx += dx * dx;
        }
        return BigDecimal.valueOf(sxy / sxx * 7).setScale(2, RoundingMode.HALF_UP);
    }

    public WeightOverviewDto getOverview() {
        List<WeightRecord> history = weightRepository.findAllOrderByDate();
        BigDecimal currentWeight = weightRepository.findLatest()
                .map(WeightRecord::getWeightKg)
                .orElseGet(() -> profileRepository.findFirst()
                        .map(AthleteProfile::getWeightKg)
                        .orElse(null));

        WeightGoal goal = weightRepository.findActiveGoal().orElse(null);
        WeightGoalDto goalDto = goal != null ? toGoalDto(goal) : null;

        // Training calories last 7 days
        OffsetDateTime now = OffsetDateTime.now(clock);
        OffsetDateTime sevenDaysAgo = now.minusDays(7);
        List<ActivityCoreView> recentActivities = activityReadRepository.findCoresBetween(sevenDaysAgo, now);
        int weeklyTrainingCaloriesInt = recentActivities.stream().mapToInt(WeightService::rideKcal).sum();
        boolean energyNeedPartial = recentActivities.stream().anyMatch(a -> a.isCycling() && a.getCalories() == null && kjFromPower(a) == null);
        BigDecimal weeklyTrainingCalories = BigDecimal.valueOf(weeklyTrainingCaloriesInt);

        BigDecimal dailyCaloricNeed = null;
        BigDecimal adjustedDailyTdee = null;
        BigDecimal dailyDeficit = null;
        BigDecimal weeksRemaining = null;
        BigDecimal recommendedDailyCalories = null;

        Double bmrOrNull = currentWeight != null ? calculateBmr(currentWeight) : null;
        if (bmrOrNull != null) {
            // BMR only (no activity factor)
            double bmr = bmrOrNull;
            // TDEE = BMR * 1.2 (sedentary base) + weekly training calories / 7
            double dailyFromTraining = weeklyTrainingCaloriesInt / 7.0;
            double tdee = bmr * 1.2 + dailyFromTraining;
            dailyCaloricNeed = BigDecimal.valueOf(tdee).setScale(0, RoundingMode.HALF_UP);
            adjustedDailyTdee = dailyCaloricNeed;

            if (goal != null) {
                long daysToGoal = ChronoUnit.DAYS.between(LocalDate.now(clock), goal.getTargetDate());
                if (daysToGoal > 0) {
                    weeksRemaining = BigDecimal.valueOf(daysToGoal).divide(SEVEN, 1, RoundingMode.HALF_UP);
                    BigDecimal weightDiff = currentWeight.subtract(goal.getTargetWeightKg());
                    BigDecimal totalKcalDiff = weightDiff.multiply(KCAL_PER_KG_FAT);
                    dailyDeficit = totalKcalDiff.divide(BigDecimal.valueOf(daysToGoal), 0, RoundingMode.HALF_UP);
                    // a goal too fast for its date asks for less than the body burns at rest: no lower than BMR
                    recommendedDailyCalories = adjustedDailyTdee.subtract(dailyDeficit)
                            .max(BigDecimal.valueOf(bmr).setScale(0, RoundingMode.HALF_UP));
                }
            }
        }

        BigDecimal weeklyWeightChange = weeklyTrend(history);

        // Data confidence
        String dataConfidence;
        String dataConfidenceCode;
        if (history.size() >= 4) {
            dataConfidence = "wysoki";
            dataConfidenceCode = "HIGH";
        } else if (history.size() >= 2) {
            dataConfidence = "średni";
            dataConfidenceCode = "MEDIUM";
        } else {
            dataConfidence = "niski";
            dataConfidenceCode = "LOW";
        }

        return WeightOverviewDto.builder()
                .currentWeightKg(currentWeight)
                .goal(goalDto)
                .dailyCaloricNeed(dailyCaloricNeed)
                .dailyDeficitOrSurplus(dailyDeficit)
                .weeksRemaining(weeksRemaining)
                .history(history.stream().map(this::toDto).toList())
                .weeklyTrainingCalories(weeklyTrainingCalories)
                .adjustedDailyTdee(adjustedDailyTdee)
                .recommendedDailyCalories(recommendedDailyCalories)
                .weeklyWeightChange(weeklyWeightChange)
                .dataConfidence(dataConfidence)
                .dataConfidenceCode(dataConfidenceCode)
                .energyNeedPartial(energyNeedPartial)
                .build();
    }

    public List<WeightRecordDto> getHistory(LocalDate from, LocalDate to) {
        List<WeightRecord> records;
        if (from != null && to != null) {
            records = weightRepository.findByDateRange(from, to);
        } else {
            records = weightRepository.findAllOrderByDate();
        }
        return records.stream().map(this::toDto).toList();
    }

    public WeightRecordDto addWeight(AddWeightRequest request) {
        // Upsert: if record for this date exists, update it
        WeightRecord existing = weightRepository.findByDate(request.getRecordedDate()).orElse(null);

        WeightRecord record = WeightRecord.builder()
                .id(existing != null ? existing.getId() : null)
                .weightKg(request.getWeightKg())
                .recordedDate(request.getRecordedDate())
                .notes(request.getNotes())
                .createdAt(existing != null ? existing.getCreatedAt() : Instant.now())
                .build();

        WeightRecord saved = weightRepository.save(record);

        // the profile keeps the newest weight: a back-dated entry must not replace today's
        weightRepository.findLatest().map(WeightRecord::getWeightKg).ifPresent(this::updateProfileWeight);

        return toDto(saved);
    }

    public WeightGoalDto setGoal(SetWeightGoalRequest request) {
        // Replace any existing goal
        weightRepository.findActiveGoal().ifPresent(g -> weightRepository.deleteGoal(g.getId()));

        WeightGoal goal = WeightGoal.builder()
                .targetWeightKg(request.getTargetWeightKg())
                .targetDate(request.getTargetDate())
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        return toGoalDto(weightRepository.saveGoal(goal));
    }

    public void deleteGoal(UUID id) {
        weightRepository.deleteGoal(id);
    }

    /** Mifflin-St Jeor resting energy; null unless height, sex and birth date are all known (no defaults). */
    Double calculateBmr(BigDecimal weightKg) {
        AthleteProfile p = profileRepository.findFirst().orElse(null);
        if (p == null || p.getHeightCm() == null || p.getSex() == null || p.getDateOfBirth() == null) return null;
        int age = (int) ChronoUnit.YEARS.between(p.getDateOfBirth(), LocalDate.now(clock));
        return 10.0 * weightKg.doubleValue() + 6.25 * p.getHeightCm() - 5.0 * age + ("FEMALE".equals(p.getSex()) ? -161 : 5);
    }

    private static int rideKcal(ActivityCoreView a) {
        if (a.getCalories() != null) return a.getCalories();
        Double kj = kjFromPower(a);
        return kj != null ? (int) Math.round(kj) : 0;
    }

    /**
     * Mechanical work in kJ from measured power. For cycling kJ is approximately kcal (gross efficiency ~22-25 %
     * cancels the 4.184 kJ/kcal factor, a standard rule of thumb), so no conversion is applied.
     */
    private static Double kjFromPower(ActivityCoreView a) {
        if (!Boolean.TRUE.equals(a.getDeviceWatts()) || a.getAvgPowerW() == null || a.getMovingTimeSec() == null) return null;
        return a.getAvgPowerW() * a.getMovingTimeSec() / 1000.0;
    }

    private void updateProfileWeight(BigDecimal weightKg) {
        profileRepository.findFirst().ifPresent(profile ->
                profileRepository.save(profile.toBuilder().weightKg(weightKg).updatedAt(Instant.now()).build()));
    }

    private WeightRecordDto toDto(WeightRecord record) {
        return WeightRecordDto.builder()
                .id(record.getId())
                .weightKg(record.getWeightKg())
                .recordedDate(record.getRecordedDate())
                .notes(record.getNotes())
                .createdAt(record.getCreatedAt())
                .build();
    }

    private WeightGoalDto toGoalDto(WeightGoal goal) {
        return WeightGoalDto.builder()
                .id(goal.getId())
                .targetWeightKg(goal.getTargetWeightKg())
                .targetDate(goal.getTargetDate())
                .createdAt(goal.getCreatedAt())
                .updatedAt(goal.getUpdatedAt())
                .build();
    }
}
