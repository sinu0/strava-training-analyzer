package pl.strava.analizator.elevation.application.dto;

import java.util.List;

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
public class ElevationResponse {
    /** Metres per requested point; {@code null} = no elevation data. */
    private List<Double> elevations;
}
