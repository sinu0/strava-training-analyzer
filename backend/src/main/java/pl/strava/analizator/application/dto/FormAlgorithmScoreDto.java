package pl.strava.analizator.application.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FormAlgorithmScoreDto {
    /** baseline, lightgbm or mlp. */
    private String name;
    /** Mean absolute out-of-sample error in log units (0.03 ~ 3%). */
    private Double mae;
    private Integer rows;
}
