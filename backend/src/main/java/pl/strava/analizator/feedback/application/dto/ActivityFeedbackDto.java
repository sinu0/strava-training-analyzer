package pl.strava.analizator.feedback.application.dto;

import java.time.Instant;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ActivityFeedbackDto {
    private UUID activityId;
    /** Session RPE, Borg CR-10 (1-10). */
    private int rpe;
    /** Leg freshness 1-5 (5 = fresh), optional. */
    private Integer legs;
    private String note;
    /** USER or WORKOUT_PLAYER (taken from the in-app workout summary). */
    private String source;
    private Instant updatedAt;
    /** RPE x moving minutes (Foster 2001); null when duration is unknown. */
    private Double sessionLoad;
}
