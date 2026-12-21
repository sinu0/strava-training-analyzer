package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.ReadinessCheckInDto;
import pl.strava.analizator.application.dto.ReadinessDto;
import pl.strava.analizator.application.dto.ReadinessHealthSignalsDto;
import pl.strava.analizator.application.dto.ReadinessSessionVariantDto;
import pl.strava.analizator.application.dto.ReadinessWindowDto;
import pl.strava.analizator.application.dto.SaveReadinessCheckInRequest;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.model.DataAvailability;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.state.DayTypeClassifier;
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
                    .description("Brak wiarygodnych danych obciążenia. Gotowość treningowa nie została obliczona.")
                    .sessionVariants(List.of())
                    .qualityWindows(List.of())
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
        DayTypeClassifier.DayType dayType = DayTypeClassifier.classify(score, tsb, ctl, atl);
        List<ReadinessWindowDto> qualityWindows = buildQualityWindows(score, tsb, ctl, atl);
        ReadinessWindowDto bestQualityWindow = selectBestQualityWindow(qualityWindows);

        String level;
        String description;
        if (score >= 95) {
            level = "pełna moc";
            description = "Szczytowa forma, idealny dzień na zawody lub test FTP";
        } else if (score >= 75) {
            level = "energia";
            description = "Organizm wypoczęty, dobry dzień na intensywny trening";
        } else if (score >= 55) {
            level = "dobra";
            description = "Dobra gotowość, można trenować z solidnym obciążeniem";
        } else if (score >= 35) {
            level = "zmęczenie";
            description = "Umiarkowana gotowość, lżejszy trening lub aktywny odpoczynek";
        } else if (score >= 15) {
            level = "trudność";
            description = "Organizm zmęczony, zalecany odpoczynek lub lekki trening";
        } else {
            level = "wyczerpanie";
            description = "Pełne wyczerpanie, odpoczynek jest priorytetem";
        }

        return ReadinessDto.builder()
                .availability(DataAvailability.AVAILABLE)
                .score(score)
                .level(level)
                .tsb(tsb)
                .ctl(ctl)
                .atl(atl)
                .description(description)
                .dayType(dayType.type())
                .dayLabel(dayType.label())
                .dayFocus(dayType.focus())
                .sessionVariants(buildSessionVariants(dayType.type()))
                .tomorrowHint(buildTomorrowHint(dayType.type()))
                .bestQualityWindowLabel(bestQualityWindow != null ? bestQualityWindow.getLabel() : null)
                .qualityWindowSummary(buildQualityWindowSummary(bestQualityWindow))
                .qualityWindows(qualityWindows)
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

    private List<ReadinessWindowDto> buildQualityWindows(int score, double tsb, double ctl, double atl) {
        return List.of(
                buildQualityWindow("Dziś", LocalDate.now(clock), score, tsb, ctl, atl),
                buildQualityWindow("Jutro", LocalDate.now(clock).plusDays(1), forecastScore(score, tsb, 1), forecastTsb(tsb, score, 1), ctl, atl),
                buildQualityWindow("Pojutrze", LocalDate.now(clock).plusDays(2), forecastScore(score, tsb, 2), forecastTsb(tsb, score, 2), ctl, atl));
    }

    private ReadinessWindowDto buildQualityWindow(String label, LocalDate date, int score, double tsb, double ctl, double atl) {
        DayTypeClassifier.DayType decision = DayTypeClassifier.classify(score, tsb, ctl, atl);
        return ReadinessWindowDto.builder()
                .date(date)
                .label(label)
                .score(score)
                .recommendation(classifyQualityRecommendation(score, decision.type()))
                .focus(decision.focus())
                .build();
    }

    private int forecastScore(int score, double tsb, int dayOffset) {
        if (score >= 75) {
            return clampReadinessScore(score - (dayOffset == 1 ? 6 : 10));
        }
        if (tsb <= -15) {
            return clampReadinessScore(score + (dayOffset == 1 ? 12 : 18));
        }
        if (tsb < 0) {
            return clampReadinessScore(score + (dayOffset == 1 ? 8 : 12));
        }
        return clampReadinessScore(score + (dayOffset == 1 ? 2 : 0));
    }

    private double forecastTsb(double tsb, int score, int dayOffset) {
        if (score >= 75) {
            return tsb - (dayOffset == 1 ? 5 : 8);
        }
        if (tsb <= -15) {
            return tsb + (dayOffset == 1 ? 8 : 14);
        }
        if (tsb < 0) {
            return tsb + (dayOffset == 1 ? 6 : 10);
        }
        return tsb;
    }

    private String classifyQualityRecommendation(int score, String dayType) {
        if (score >= 70 && ("HIGH_INTENSITY".equals(dayType) || "TEMPO".equals(dayType))) {
            return "BEST_QUALITY";
        }
        if (score >= 55 && "TEMPO".equals(dayType)) {
            return "BEST_QUALITY";
        }
        if (score >= 45) {
            return "CONTROLLED";
        }
        return "PROTECT";
    }

    private String buildQualityWindowSummary(ReadinessWindowDto bestQualityWindow) {
        if (bestQualityWindow == null) {
            return "Brak czytelnego okna jakości na najbliższe 72h.";
        }
        return "Najlepsze okno jakości wypada %s, jeśli utrzymasz kontrolę obciążenia.".formatted(
                bestQualityWindow.getLabel().toLowerCase());
    }

    private ReadinessWindowDto selectBestQualityWindow(List<ReadinessWindowDto> qualityWindows) {
        return qualityWindows.stream()
                .filter(window -> "BEST_QUALITY".equals(window.getRecommendation()))
                .findFirst()
                .orElseGet(() -> qualityWindows.stream()
                        .filter(window -> window.getScore() >= 55)
                        .findFirst()
                        .orElseGet(() -> qualityWindows.stream()
                                .max(Comparator.comparingInt(ReadinessWindowDto::getScore))
                                .orElse(null)));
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

    private List<ReadinessSessionVariantDto> buildSessionVariants(String dayType) {
        return switch (dayType) {
            case "OFF" -> List.of(
                    session("Pełne wolne", 0, "Brak", 0),
                    session("Mobilność", 20, "Bardzo lekko", 5),
                    session("Spacer / rozruch", 30, "Bardzo lekko", 10)
            );
            case "RECOVERY" -> List.of(
                    session("Krótka regeneracja", 30, "<55% FTP", 15),
                    session("Spokojny spin", 45, "55-60% FTP", 22),
                    session("Dłuższe rozkręcenie", 60, "55-60% FTP", 30)
            );
            case "ENDURANCE" -> List.of(
                    session("Krótki tlen", 45, "60-70% FTP", 35),
                    session("Tlen podstawowy", 75, "65-72% FTP", 52),
                    session("Długi tlen", 120, "65-72% FTP", 80)
            );
            case "TEMPO" -> List.of(
                    session("Tempo short", 45, "80-88% FTP", 45),
                    session("Tempo steady", 75, "80-88% FTP", 65),
                    session("Tempo + tlen", 105, "75-88% FTP", 82)
            );
            case "THRESHOLD" -> List.of(
                    session("Sweet spot", 45, "88-94% FTP", 52),
                    session("Próg", 75, "95-100% FTP", 72),
                    session("Długi próg", 105, "90-100% FTP", 88)
            );
            default -> List.of(
                    session("VO2 short", 45, "110-120% FTP", 55),
                    session("VO2 classic", 75, "108-120% FTP", 74),
                    session("Mocny akcent + tlen", 105, "70-120% FTP", 90)
            );
        };
    }

    private ReadinessSessionVariantDto session(String title, int durationMinutes, String targetPower, int targetTss) {
        return ReadinessSessionVariantDto.builder()
                .title(title)
                .durationMinutes(durationMinutes)
                .targetPower(targetPower)
                .targetTss(targetTss)
                .fuelingHint(buildFuelingHint(targetPower, durationMinutes, targetTss))
                .recoveryHint(buildRecoveryHint(targetPower, durationMinutes, targetTss))
                .build();
    }

    private String buildFuelingHint(String targetPower, int durationMinutes, int targetTss) {
        if (durationMinutes == 0) {
            return "Jedz normalnie; nie potrzebujesz dodatkowego ładowania pod tę opcję.";
        }
        if (isHighIntensity(targetPower, targetTss)) {
            return "Przed: lekki posiłek 2-3 h wcześniej. W trakcie: 60-80 g węgli/h + elektrolity.";
        }
        if (durationMinutes >= 45 || targetTss >= 35) {
            return "Przed: lekki posiłek 2-3 h wcześniej. W trakcie: 30-45 g węgli/h + bidon z elektrolitami.";
        }
        return "Lekki posiłek 2-3 h wcześniej, a w trakcie woda lub lekki bidon; 20-30 g węgli wystarczy przy końcówce sesji.";
    }

    private String buildRecoveryHint(String targetPower, int durationMinutes, int targetTss) {
        if (durationMinutes == 0) {
            return "Priorytet: sen, spacer i lekka mobilność zamiast dokładania kolejnego bodźca.";
        }
        if (isHighIntensity(targetPower, targetTss)) {
            return "Po treningu dołóż węgle + 20-30 g białka, schłodzenie 10 min i spokojny wieczór bez drugiego bodźca.";
        }
        if (durationMinutes >= 90 || targetTss >= 70) {
            return "Po treningu uzupełnij płyny i 20-30 g białka, a wieczorem postaw na spokojne nogi i sen.";
        }
        return "Po treningu 20-30 g białka, nawodnienie i krótka mobilność wystarczą.";
    }

    private boolean isHighIntensity(String targetPower, int targetTss) {
        return targetPower.contains("95-")
                || targetPower.contains("108-")
                || targetPower.contains("110-")
                || targetTss >= 74;
    }

    private String buildTomorrowHint(String dayType) {
        return switch (dayType) {
            case "OFF" -> "Jutro sprawdź świeżość; jeśli noga odżyje, wróć do lekkiego tlenu.";
            case "RECOVERY" -> "Jutro nadal trzymaj luz albo wejdź w spokojny tlen, jeśli samopoczucie się poprawi.";
            case "ENDURANCE" -> "Jutro nadal spokojnie albo wejście w tempo, jeśli noga będzie świeża.";
            case "TEMPO" -> "Jutro preferuj tlen lub lekką regenerację przed kolejnym mocniejszym akcentem.";
            case "THRESHOLD", "HIGH_INTENSITY" ->
                    "Jutro preferowana regeneracja albo bardzo lekki tlen; nie dokładaj drugiego mocnego dnia.";
            default -> "Jutro utrzymaj spokojniejszy dzień i obserwuj reakcję organizmu.";
        };
    }
}
