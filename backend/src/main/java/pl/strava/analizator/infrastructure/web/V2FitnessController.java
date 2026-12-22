package pl.strava.analizator.infrastructure.web;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.ForecastDto;
import pl.strava.analizator.application.dto.HrModelHistoryDto;
import pl.strava.analizator.application.dto.RideCardiacCostDto;
import pl.strava.analizator.application.dto.TrainingBlocksDto;
import pl.strava.analizator.application.dto.TrainingStateDto;
import pl.strava.analizator.application.fitness.FitnessService;
import pl.strava.analizator.application.fitness.TrainingBlocksService;
import pl.strava.analizator.application.fitness.TrainingStateService;
import pl.strava.analizator.domain.i18n.Lang;

/** Physiological fitness from the heart-rate model: markers over time and per-ride cardiac cost. */
@RestController
@RequestMapping("/api/v2/fitness")
@RequiredArgsConstructor
public class V2FitnessController {

    private final FitnessService fitnessService;
    private final TrainingStateService trainingStateService;
    private final TrainingBlocksService trainingBlocksService;

    @GetMapping("/hr-model")
    public HrModelHistoryDto getHrModel(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (from != null && to != null && !from.isBefore(to)) {
            throw new IllegalArgumentException(Lang.of("Data początkowa nie może być późniejsza niż końcowa.", "The start date must not be later than the end date."));
        }
        return fitnessService.history(from, to);
    }

    @GetMapping("/blocks")
    public TrainingBlocksDto getBlocks() {
        return trainingBlocksService.blocks();
    }

    @GetMapping("/forecast")
    public ResponseEntity<ForecastDto> getForecast() {
        return fitnessService.forecast().map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/state/latest")
    public ResponseEntity<TrainingStateDto> getLatestState() {
        return trainingStateService.latest().map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/activities/{activityId}")
    public ResponseEntity<RideCardiacCostDto> getRideCost(@PathVariable UUID activityId) {
        return fitnessService.ride(activityId).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }
}
