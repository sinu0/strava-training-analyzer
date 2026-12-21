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
public class SensorStatusDto {
    /** Effective trust used by the models: TRUSTED, SUSPECT or UNTRUSTED. */
    private String trust;
    /** Stream anomaly verdict: OK, UNTRUSTED, MISSING; null when not assessed yet. */
    private String streamVerdict;
    /** Share of rejected moving samples (0..1). */
    private Double flaggedShare;
    /** User override for this ride (TRUSTED/SUSPECT/UNTRUSTED) or null. */
    private String override;
}
