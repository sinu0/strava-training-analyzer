package pl.strava.analizator.quality.adapters.web;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.quality.application.dto.ActivitySensorQualityDto;
import pl.strava.analizator.quality.application.dto.PowerCalibrationPointDto;
import pl.strava.analizator.quality.application.dto.SensorOverrideRequest;
import pl.strava.analizator.quality.application.dto.SensorPeriodDto;
import pl.strava.analizator.quality.application.dto.SensorPeriodStatusRequest;
import pl.strava.analizator.quality.application.SensorSettingsService;

/** Sensor reliability: periods (declared or detected), per-ride overrides and power-meter calibration. */
@RestController
@RequestMapping("/api/v2/sensors")
@RequiredArgsConstructor
public class V2SensorController {

    private final SensorSettingsService service;

    @GetMapping("/periods")
    public List<SensorPeriodDto> getPeriods() {
        return service.periods();
    }

    @PostMapping("/periods")
    public ResponseEntity<SensorPeriodDto> createPeriod(@RequestBody SensorPeriodDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping("/periods/{id}/status")
    public SensorPeriodDto updatePeriodStatus(@PathVariable UUID id, @RequestBody SensorPeriodStatusRequest request) {
        return service.updateStatus(id, request != null ? request.getStatus() : null);
    }

    @DeleteMapping("/periods/{id}")
    public ResponseEntity<Void> deletePeriod(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/calibration")
    public List<PowerCalibrationPointDto> getCalibration() {
        return service.calibration();
    }

    @GetMapping("/activities/{activityId}")
    public ActivitySensorQualityDto getActivityQuality(@PathVariable UUID activityId) {
        return service.activity(activityId);
    }

    @PutMapping("/activities/{activityId}/override")
    public ActivitySensorQualityDto setOverride(@PathVariable UUID activityId, @RequestBody SensorOverrideRequest request) {
        return service.setOverride(activityId, request);
    }
}
