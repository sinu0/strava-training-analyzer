package pl.strava.analizator.application.dto;

import java.time.Instant;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class FinishWorkoutExecutionRequest {
    private String idempotencyKey;
    private Instant occurredAt;
    /** "hr" or "route" when the trainer followed a heart-rate target or a route: power targets were not the goal, so no power compliance. */
    private String controlMode;
}
