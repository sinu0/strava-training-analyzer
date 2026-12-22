package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.ReadinessCheckInDto;
import pl.strava.analizator.application.dto.ReadinessDto;
import pl.strava.analizator.application.dto.ReadinessHealthSignalsDto;
import pl.strava.analizator.application.dto.SaveReadinessCheckInRequest;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.model.DataAvailability;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.state.ReadinessScore;

/** Training readiness of today: load (PMC), device health signals and the morning check-in. */
@Service
@RequiredArgsConstructor
public class ReadinessService {

    private final Clock clock;
    private final DailyMetricRepository dailyMetricRepository;
    private final AthleteProfileRepository athleteProfileRepository;
    private final DailySummaryRepository dailySummaryRepository;

    /**
     * Training readiness score based on PMC data (TSB, CTL, ATL).
     * Score 0-100: positive TSB = more rested, high CTL = good fitness base.
     */
    public ReadinessDto getReadiness() {
        LocalDate today = LocalDate.now(clock);
        // yesterday stands in only until today is rolled up; a rolled-up day without CTL is an unknown day (DECISIONS)
        LocalDate fallback = dailyMetricRepository.findNumericValue(today, "training_load_coverage").isPresent() ? today : today.minusDays(1);
        Optional<BigDecimal> tsbValue = dailyMetricRepository.findNumericValue(today, "tsb")
                .or(() -> dailyMetricRepository.findNumericValue(fallback, "tsb"));
        Optional<BigDecimal> ctlValue = dailyMetricRepository.findNumericValue(today, "ctl")
                .or(() -> dailyMetricRepository.findNumericValue(fallback, "ctl"));
        Optional<BigDecimal> atlValue = dailyMetricRepository.findNumericValue(today, "atl")
                .or(() -> dailyMetricRepository.findNumericValue(fallback, "atl"));
        DailySummary todaySummary = dailySummaryRepository.findByDate(today).orElse(null);
        // a row holding only this morning's check-in has no device data: yesterday's sleep and body battery still count
        DailySummary healthSummary = todaySummary != null && todaySummary.hasDeviceMeasure()
                ? todaySummary
                : dailySummaryRepository.findByDate(today.minusDays(1)).orElse(null);
        AthleteProfile profile = athleteProfileRepository.findFirst().orElse(null);
        ReadinessHealthSignalsDto healthSignals = buildHealthSignals(healthSummary, profile);
        ReadinessCheckInDto checkIn = buildCheckIn(todaySummary);

        if (tsbValue.isEmpty() || ctlValue.isEmpty() || atlValue.isEmpty()) {
            return ReadinessDto.builder()
                    .availability(DataAvailability.UNKNOWN)
                    .healthSignals(healthSignals)
                    .checkIn(checkIn)
                    .build();
        }

        double tsb = tsbValue.orElseThrow().doubleValue();
        // the morning's load like TSB: yesterday's CTL/ATL, so syncing today's ride does not change today's readiness
        double ctl = dailyMetricRepository.findNumericValue(today.minusDays(1), "ctl").orElse(ctlValue.orElseThrow()).doubleValue();
        double atl = dailyMetricRepository.findNumericValue(today.minusDays(1), "atl").orElse(atlValue.orElseThrow()).doubleValue();

        int baseScore = ReadinessScore.rounded(ctl, atl, tsb);
        int score = clampReadinessScore(baseScore
                + (healthSignals != null ? healthSignals.getScoreAdjustment() : 0)
                + (checkIn != null ? checkIn.getScoreAdjustment() : 0));
        return ReadinessDto.builder()
                .availability(DataAvailability.AVAILABLE)
                .score(score)
                .tsb(tsb)
                .ctl(ctl)
                .atl(atl)
                .healthSignals(healthSignals)
                .checkIn(checkIn)
                .build();
    }

    public ReadinessDto saveReadinessCheckIn(SaveReadinessCheckInRequest request) {
        LocalDate today = LocalDate.now(clock);
        Instant now = Instant.now();
        DailySummary summary = dailySummaryRepository.findByDate(today)
                .orElse(DailySummary.builder()
                        .date(today)
                        .createdAt(now)
                        .updatedAt(now)
                        .build());

        DailySummary updated = summary.toBuilder()
                .checkInSleepQuality(request.getSleepQuality())
                .checkInLegFreshness(request.getLegFreshness())
                .checkInMotivation(request.getMotivation())
                .checkInSoreness(request.getSoreness())
                .checkInUpdatedAt(now)
                .createdAt(summary.getCreatedAt() != null ? summary.getCreatedAt() : now)
                .updatedAt(now)
                .build();

        dailySummaryRepository.save(updated);
        return getReadiness();
    }

    private ReadinessHealthSignalsDto buildHealthSignals(DailySummary summary, AthleteProfile profile) {
        if (summary == null) {
            return null;
        }
        int adjustment = 0;
        if (summary.getSleepScore() != null) {
            if (summary.getSleepScore() >= 85) {
                adjustment += 4;
            } else if (summary.getSleepScore() < 60) {
                adjustment -= 8;
            } else if (summary.getSleepScore() < 70) {
                adjustment -= 4;
            }
        }
        if (summary.getBodyBattery() != null) {
            if (summary.getBodyBattery() >= 70) {
                adjustment += 5;
            } else if (summary.getBodyBattery() < 35) {
                adjustment -= 8;
            } else if (summary.getBodyBattery() < 50) {
                adjustment -= 4;
            }
        }

        BigDecimal restingHrDelta = BigDecimal.ZERO;
        if (summary.getRestingHrBpm() != null && profile != null && profile.getRestingHrBpm() != null) {
            restingHrDelta = BigDecimal.valueOf(summary.getRestingHrBpm() - profile.getRestingHrBpm());
            if (restingHrDelta.compareTo(BigDecimal.valueOf(5)) >= 0) {
                adjustment -= 6;
            } else if (restingHrDelta.compareTo(BigDecimal.valueOf(3)) >= 0) {
                adjustment -= 3;
            } else if (restingHrDelta.compareTo(BigDecimal.valueOf(-3)) <= 0) {
                adjustment += 2;
            }
        }

        if (summary.getSleepScore() == null && summary.getBodyBattery() == null && summary.getRestingHrBpm() == null) {
            return null;
        }

        return ReadinessHealthSignalsDto.builder()
                .sourceDate(summary.getDate())
                .sleepScore(summary.getSleepScore())
                .bodyBattery(summary.getBodyBattery())
                .restingHrBpm(summary.getRestingHrBpm())
                .restingHrDelta(restingHrDelta.compareTo(BigDecimal.ZERO) == 0 ? null : restingHrDelta)
                .scoreAdjustment(adjustment)
                .build();
    }

    private ReadinessCheckInDto buildCheckIn(DailySummary summary) {
        if (summary == null
                || summary.getCheckInSleepQuality() == null
                || summary.getCheckInLegFreshness() == null
                || summary.getCheckInMotivation() == null
                || summary.getCheckInSoreness() == null) {
            return null;
        }
        return ReadinessCheckInDto.builder()
                .date(summary.getDate())
                .sleepQuality(summary.getCheckInSleepQuality())
                .legFreshness(summary.getCheckInLegFreshness())
                .motivation(summary.getCheckInMotivation())
                .soreness(summary.getCheckInSoreness())
                .scoreAdjustment(summary.checkInAdjustment())
                .updatedAt(summary.getCheckInUpdatedAt())
                .build();
    }

    private int clampReadinessScore(int score) {
        return Math.max(0, Math.min(100, score));
    }
}
