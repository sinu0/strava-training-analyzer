package pl.strava.analizator.weight.adapters.web;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.weight.application.WeightService;
import pl.strava.analizator.weight.application.dto.AddWeightRequest;
import pl.strava.analizator.weight.application.dto.SetWeightGoalRequest;
import pl.strava.analizator.weight.application.dto.WeightGoalDto;
import pl.strava.analizator.weight.application.dto.WeightOverviewDto;
import pl.strava.analizator.weight.application.dto.WeightRecordDto;

@RestController
@RequestMapping("/api/weight")
@RequiredArgsConstructor
public class WeightController {

    private final WeightService weightService;

    @GetMapping
    public ResponseEntity<WeightOverviewDto> getOverview() {
        return ResponseEntity.ok(weightService.getOverview());
    }

    @PostMapping
    public ResponseEntity<WeightRecordDto> addWeight(
            @Validated @RequestBody AddWeightRequest request) {
        return ResponseEntity.ok(weightService.addWeight(request));
    }

    @PostMapping("/goal")
    public ResponseEntity<WeightGoalDto> setGoal(
            @Validated @RequestBody SetWeightGoalRequest request) {
        return ResponseEntity.ok(weightService.setGoal(request));
    }

    @DeleteMapping("/goal/{id}")
    public ResponseEntity<Void> deleteGoal(@PathVariable UUID id) {
        weightService.deleteGoal(id);
        return ResponseEntity.noContent().build();
    }
}
