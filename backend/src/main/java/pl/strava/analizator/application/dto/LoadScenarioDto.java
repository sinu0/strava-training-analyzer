package pl.strava.analizator.application.dto;

import pl.strava.analizator.domain.model.DataAvailability;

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
public class LoadScenarioDto {
    private LocalDate from;
    private LocalDate to;
    private DataAvailability availability;
    private List<String> assumptions;
    private List<LoadScenarioPointDto> points;
}
