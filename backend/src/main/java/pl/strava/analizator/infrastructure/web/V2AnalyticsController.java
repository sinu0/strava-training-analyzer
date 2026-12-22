package pl.strava.analizator.infrastructure.web;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.DataAvailability;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.AnalyticsService;
import pl.strava.analizator.application.TrainingLoadService;
import pl.strava.analizator.application.dto.LoadAnalyticsDto;
import pl.strava.analizator.application.dto.PeriodComparisonDto;
import pl.strava.analizator.application.dto.PowerAnalyticsDto;
import pl.strava.analizator.application.dto.PowerCurveDto;

@RestController
@RequestMapping("/api/v2/analytics")
@RequiredArgsConstructor
public class V2AnalyticsController {

    private final AnalyticsService analyticsService;
    private final TrainingLoadService trainingLoadService;

    @GetMapping("/compare")
    public PeriodComparisonDto compare(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate period1From,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate period1To,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate period2From,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate period2To) {
        validateRange(period1From, period1To);
        validateRange(period2From, period2To);
        return analyticsService.comparePeriodsTyped(period1From, period1To, period2From, period2To);
    }

    @GetMapping("/load")
    public LoadAnalyticsDto load(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        validateRange(from, to);
        return trainingLoadService.getLoad(from, to);
    }

    @GetMapping("/power")
    public PowerAnalyticsDto power(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "false") boolean includeUnverified) {
        validateRange(from, to);
        PowerCurveDto curve = analyticsService.getPowerCurve(from, to, includeUnverified);
        boolean available = curve.getEfforts() != null && !curve.getEfforts().isEmpty();
        return PowerAnalyticsDto.builder().from(from).to(to)
                .availability(available ? includeUnverified ? DataAvailability.PARTIAL : DataAvailability.AVAILABLE : DataAvailability.UNKNOWN)
                .curve(curve)
                .ftp(analyticsService.getFtpProgress(from, to))
                // Withheld from V2 until the sampling assumptions and backtest are validated.
                .durability(null)
                .build();
    }

    private void validateRange(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) throw new IllegalArgumentException(Lang.of("Data początkowa nie może być późniejsza niż końcowa.", "The start date must not be later than the end date."));
    }

}
