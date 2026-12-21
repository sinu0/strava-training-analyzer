package pl.strava.analizator.quality.application.dto;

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
public class SensorOverrideRequest {
    /** POWER or HR. */
    private String sensor;
    /** TRUSTED, SUSPECT, UNTRUSTED, or null to remove the override. */
    private String trust;
    private String note;
}
