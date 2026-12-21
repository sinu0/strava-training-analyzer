package pl.strava.analizator.form.application.dto;

import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EffortFormDto {
    private UUID effortId;
    private long segmentId;
    private String segmentName;
    private Integer elapsedTimeSec;
    private Double actualSpeedKmh;
    private Double expectedSpeedKmh;
    /** Speed vs expectation in percent (null = no trusted prediction). */
    private Double speedDeltaPct;
    private Integer actualPowerW;
    private Double expectedPowerW;
    /** Measured power vs expectation in percent (null = no measured power or no trusted prediction). */
    private Double powerDeltaPct;
}
