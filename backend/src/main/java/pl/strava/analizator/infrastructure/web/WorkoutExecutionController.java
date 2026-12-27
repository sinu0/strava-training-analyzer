package pl.strava.analizator.infrastructure.web;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.RideRecordingService;
import pl.strava.analizator.application.WorkoutActivityMatchingService;
import pl.strava.analizator.application.WorkoutExecutionService;
import pl.strava.analizator.application.dto.ClaimWorkoutExecutionRequest;
import pl.strava.analizator.application.dto.RideCandidateDto;
import pl.strava.analizator.application.dto.LinkRideRequest;
import pl.strava.analizator.application.WorkoutExportService;
import pl.strava.analizator.application.WorkoutTemplateService;
import pl.strava.analizator.application.dto.WorkoutTemplateDto;
import pl.strava.analizator.application.dto.FinishWorkoutExecutionRequest;
import pl.strava.analizator.application.dto.RideSampleChunkRequest;
import pl.strava.analizator.application.dto.StartWorkoutExecutionRequest;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.application.dto.WorkoutDeliveryCapabilityDto;
import pl.strava.analizator.application.dto.WorkoutExecutionDto;
import pl.strava.analizator.application.dto.WorkoutExecutionEventRequest;
import pl.strava.analizator.application.dto.WorkoutFeedbackRequest;

@RestController
@RequestMapping("/api/v2/workouts")
@RequiredArgsConstructor
public class WorkoutExecutionController {
    private final WorkoutExecutionService executionService;
    private final WorkoutExportService exportService;
    private final RideRecordingService recordingService;
    private final WorkoutTemplateService templateService;
    private final WorkoutActivityMatchingService matchingService;

    @PostMapping(value = "/templates/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public WorkoutTemplateDto importZwo(@RequestParam("file") MultipartFile file) throws IOException {
        return templateService.importZwo(file.getBytes());
    }

    @GetMapping("/scheduled/{id}")
    public TrainingPlanDto scheduled(@PathVariable UUID id) {
        var plan = exportService.findScheduled(id);
        return TrainingPlanDto.fromDomain(plan, plan.getWorkoutNameSnapshot(), null);
    }

    @GetMapping("/scheduled/{id}/ride-candidates")
    public List<RideCandidateDto> rideCandidates(@PathVariable UUID id) {
        return matchingService.rideCandidates(id).stream().map(RideCandidateDto::fromDomain).toList();
    }

    @PostMapping("/scheduled/{id}/link")
    public ResponseEntity<Void> linkRide(@PathVariable UUID id, @RequestBody LinkRideRequest request) {
        if (request.getActivityId() == null) {
            throw new IllegalArgumentException("activityId is required");
        }
        matchingService.linkManually(id, request.getActivityId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/scheduled/{id}/executions/start")
    public WorkoutExecutionDto start(@PathVariable UUID id, @RequestBody StartWorkoutExecutionRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.start(id, request.getIdempotencyKey(),
                request.getOccurredAt(), request.getDeliveryMethod()));
    }

    @GetMapping("/executions/active")
    public ResponseEntity<WorkoutExecutionDto> active() {
        var active = executionService.active();
        return active == null ? ResponseEntity.noContent().build()
                : ResponseEntity.ok(WorkoutExecutionDto.fromDomain(active));
    }

    @GetMapping("/executions/{id}")
    public WorkoutExecutionDto execution(@PathVariable UUID id) {
        return WorkoutExecutionDto.fromDomain(executionService.get(id));
    }

    @PostMapping("/executions/{id}/claim")
    public WorkoutExecutionDto claim(@PathVariable UUID id, @RequestBody ClaimWorkoutExecutionRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.claim(id, request.getDeviceId(),
                request.getDeviceName(), request.isTakeover()));
    }

    @PostMapping("/executions/{id}/events")
    public WorkoutExecutionDto event(@PathVariable UUID id, @RequestBody WorkoutExecutionEventRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.applyEvent(id, request));
    }

    @PostMapping("/executions/{id}/complete")
    public WorkoutExecutionDto complete(@PathVariable UUID id, @RequestBody FinishWorkoutExecutionRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.finish(id, request.getIdempotencyKey(),
                request.getOccurredAt(), false, request.getControlMode(), request.getDeviceId()));
    }

    @PostMapping("/executions/{id}/abort")
    public WorkoutExecutionDto abort(@PathVariable UUID id, @RequestBody FinishWorkoutExecutionRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.finish(id, request.getIdempotencyKey(),
                request.getOccurredAt(), true, request.getControlMode(), request.getDeviceId()));
    }

    @PutMapping("/executions/{id}/feedback")
    public WorkoutExecutionDto feedback(@PathVariable UUID id, @RequestBody WorkoutFeedbackRequest request) {
        return WorkoutExecutionDto.fromDomain(executionService.feedback(id, request.getRpe(),
                request.getFeeling(), request.getNotes()));
    }

    @PostMapping("/executions/{id}/samples")
    public ResponseEntity<Void> samples(@PathVariable UUID id, @RequestBody RideSampleChunkRequest request) {
        recordingService.saveChunk(id, request.getChunkIndex(), request.getSamples());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/executions/{id}/export/activity.fit")
    public ResponseEntity<byte[]> exportActivityFit(@PathVariable UUID id) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"trainer-ride-" + id + ".fit\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(recordingService.exportActivityFit(id));
    }

    @GetMapping("/scheduled/{id}/export/fit")
    public ResponseEntity<byte[]> exportFit(@PathVariable UUID id) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"scheduled-workout.fit\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(exportService.exportScheduledAsFit(id));
    }

    @GetMapping("/scheduled/{id}/export/zwo")
    public ResponseEntity<byte[]> exportZwo(@PathVariable UUID id) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"scheduled-workout.zwo\"")
                .contentType(MediaType.APPLICATION_XML)
                .body(exportService.exportScheduledAsZwo(id));
    }

    @GetMapping("/delivery-capabilities")
    public List<WorkoutDeliveryCapabilityDto> capabilities() {
        return exportService.deliveryCapabilities().stream().map(WorkoutDeliveryCapabilityDto::fromDomain).toList();
    }
}
