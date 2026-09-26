package pl.strava.analizator.application.dto;

import java.time.LocalDate;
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
public class ForecastDto {
    /** What is forecast: the next session's cardiac cost (bpm). */
    private String target;
    private Integer sessions;
    private String champion;
    /** Published only when the best model beats both baselines (recent average, overall mean) by 5%. */
    private boolean trusted;
    @Builder.Default
    private List<FormAlgorithmScoreDto> algorithms = List.of();
    private LocalDate nextDate;
    private Double nextValue;
}
