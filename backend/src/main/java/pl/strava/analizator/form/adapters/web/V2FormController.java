package pl.strava.analizator.form.adapters.web;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.form.application.dto.ActivityFormDto;
import pl.strava.analizator.form.application.dto.FormHistoryDto;
import pl.strava.analizator.form.application.dto.FormModelStatusDto;
import pl.strava.analizator.application.dto.ProcessingJobDto;
import pl.strava.analizator.form.application.FormModelDisabledException;
import pl.strava.analizator.form.application.FormModelJobService;
import pl.strava.analizator.form.application.FormScoreService;

/** Day-form model (ML): model card, form history, per-ride breakdown and retraining. */
@RestController
@RequestMapping("/api/v2/form")
@RequiredArgsConstructor
public class V2FormController {

    private final FormScoreService formScoreService;
    private final FormModelJobService formModelJobService;

    @GetMapping("/model")
    public FormModelStatusDto getModel() {
        return formScoreService.status();
    }

    @GetMapping("/history")
    public FormHistoryDto getHistory(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (from != null && to != null && !from.isBefore(to)) {
            throw new IllegalArgumentException(Lang.of("Data początkowa nie może być późniejsza niż końcowa.", "The start date must not be later than the end date."));
        }
        return formScoreService.history(from, to);
    }

    @GetMapping("/activities/{activityId}")
    public ResponseEntity<ActivityFormDto> getActivityForm(@PathVariable UUID activityId) {
        return formScoreService.activity(activityId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/jobs")
    public ResponseEntity<ProcessingJobDto> createTrainingJob() {
        return ResponseEntity.accepted().body(ProcessingJobDto.from(formModelJobService.create()));
    }

    @ExceptionHandler(FormModelDisabledException.class)
    public ResponseEntity<Map<String, String>> handleDisabled(FormModelDisabledException exception) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", exception.getMessage()));
    }
}
