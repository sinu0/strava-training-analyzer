package pl.strava.analizator.application;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.WorkoutDeliveryCapability;
import pl.strava.analizator.domain.port.WorkoutDeliveryPort;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutFileExporter;

@Service
@RequiredArgsConstructor
public class WorkoutExportService {

    private final TrainingPlanRepository trainingPlanRepository;
    private final AthleteProfileRepository athleteProfileRepository;
    private final WorkoutFileExporter workoutFileExporter;
    private final WorkoutDeliveryPort deliveryPort;

    /** How a workout can reach the trainer (file export, Bluetooth, …). */
    public List<WorkoutDeliveryCapability> deliveryCapabilities() {
        return deliveryPort.capabilities();
    }

    public byte[] exportScheduledAsZwo(UUID scheduledWorkoutId) {
        TrainingPlan plan = findScheduled(scheduledWorkoutId);
        return workoutFileExporter.encodeAsZwo(snapshot(plan));
    }

    public byte[] exportScheduledAsFit(UUID scheduledWorkoutId) {
        TrainingPlan plan = findScheduled(scheduledWorkoutId);
        return workoutFileExporter.encodeAsFit(snapshot(plan), scheduledFtp(plan));
    }

    public TrainingPlan findScheduled(UUID id) {
        return trainingPlanRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Scheduled workout not found: " + id));
    }

    private WorkoutTemplate snapshot(TrainingPlan plan) {
        if (plan.getWorkoutStepsSnapshot() == null || plan.getWorkoutStepsSnapshot().isEmpty()) {
            throw new IllegalStateException("Scheduled workout does not contain an immutable step snapshot");
        }
        return WorkoutTemplate.builder()
                .id(plan.getWorkoutTemplateId()).revisionId(plan.getWorkoutTemplateRevisionId())
                .revision(plan.getWorkoutTemplateRevision() != null ? plan.getWorkoutTemplateRevision() : 1)
                .name(plan.getWorkoutNameSnapshot() != null ? plan.getWorkoutNameSnapshot() : plan.getPlannedDescription())
                .steps(plan.getWorkoutStepsSnapshot()).targetDurationMin(plan.getPlannedDurationMin())
                .targetTss(plan.getPlannedTss()).build();
    }

    /**
     * Today's FTP, the plan's copy from the day it was planned only when the profile has none (a workout planned
     * weeks before a ramp test still exported the old watts). Null when unknown: the export never invents an FTP.
     */
    private Integer scheduledFtp(TrainingPlan plan) {
        return athleteProfileRepository.findFirst()
                .map(p -> p.getFtpWatts() != null && p.getFtpWatts() > 0 ? p.getFtpWatts().intValue() : null)
                .orElse(plan.getFtpWatts());
    }
}
