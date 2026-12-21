package pl.strava.analizator.quality.application.dto;

import java.time.LocalDate;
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
public class PowerCalibrationPointDto {
    private UUID activityId;
    private LocalDate date;
    /** Measured / physics-modelled power on climbs; 1.0 = agrees with physics. */
    private Double ratio;
    private int windows;
    /** OK, OUT_OF_BAND or UNKNOWN. */
    private String verdict;
    /** Rider + bike mass assumed by the physics model. */
    private Double systemMassKg;
}
