package pl.strava.analizator.form.application.dto;

import pl.strava.analizator.application.dto.FormAlgorithmScoreDto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FormTargetMetricsDto {
    /** speed or power. */
    private String target;
    private String champion;
    /** true only when the champion beats the naive baseline; otherwise the target is not used. */
    private boolean trusted;
    private Integer scoredRows;
    private Double baselineMae;
    private Double championMae;
    @Builder.Default
    private List<FormAlgorithmScoreDto> algorithms = List.of();
}
