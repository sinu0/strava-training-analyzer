package pl.strava.analizator.domain.workout;

import pl.strava.analizator.domain.model.DataAvailability;

import lombok.Builder;
import lombok.Getter;

@Getter @Builder
public class WorkoutCompliance {
    private final DataAvailability availability;
    private final Integer score;
    private final Double coverage;
    private final String reason;
    @Builder.Default private final String algorithmVersion = WorkoutComplianceEvaluator.VERSION;
}
