package pl.strava.analizator.application.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ClaimWorkoutExecutionRequest {
    private String deviceId;
    private String deviceName;
    /** false: heartbeat of the holder (or the first claim); true: take the workout from the device that holds it. */
    private boolean takeover;
}
