package pl.strava.analizator.form.application.dto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ActivityFormDto {
    private ActivityFormSummaryDto summary;
    private String modelVersion;
    @Builder.Default
    private List<EffortFormDto> efforts = List.of();
}
