package pl.strava.analizator.infrastructure.web;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.AnalyticsService;
import pl.strava.analizator.application.ReadinessService;
import pl.strava.analizator.application.dto.FtpProgressDto;
import pl.strava.analizator.application.dto.ReadinessDto;
import pl.strava.analizator.application.dto.SaveReadinessCheckInRequest;
import pl.strava.analizator.application.dto.WeeklyMmpDto;
import pl.strava.analizator.application.dto.WeeklySummaryDto;
import pl.strava.analizator.domain.i18n.Lang;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final AnalyticsService analyticsService;
    private final ReadinessService readinessService;

    @GetMapping("/weekly-mmp")
    public ResponseEntity<List<WeeklyMmpDto>> getWeeklyMmp(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (from.isAfter(to)) {
            throw new IllegalArgumentException(Lang.of("Data początkowa nie może być późniejsza niż końcowa.", "The start date must not be later than the end date."));
        }
        return ResponseEntity.ok(analyticsService.getWeeklyMmp(from, to));
    }

    @GetMapping("/weekly")
    public ResponseEntity<List<WeeklySummaryDto>> getWeeklySummaries(
            @RequestParam(defaultValue = "8") int weeks) {
        return ResponseEntity.ok(analyticsService.getWeeklySummaries(weeks));
    }

    @GetMapping("/ftp-progress")
    public ResponseEntity<FtpProgressDto> getFtpProgress(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(analyticsService.getFtpProgress(from, to));
    }

    @GetMapping("/readiness")
    public ResponseEntity<ReadinessDto> getReadiness() {
        return ResponseEntity.ok(readinessService.getReadiness());
    }

    @PostMapping("/readiness/check-in")
    public ResponseEntity<ReadinessDto> saveReadinessCheckIn(
            @Validated @RequestBody SaveReadinessCheckInRequest request) {
        return ResponseEntity.ok(readinessService.saveReadinessCheckIn(request));
    }

}
