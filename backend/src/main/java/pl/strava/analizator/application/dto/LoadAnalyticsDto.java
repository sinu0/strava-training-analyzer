package pl.strava.analizator.application.dto;

import pl.strava.analizator.domain.model.DataAvailability;

import java.time.LocalDate;
import java.math.BigDecimal;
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
public class LoadAnalyticsDto {
    private LocalDate from;
    private LocalDate to;
    private LocalDate asOf;
    private DataAvailability availability;
    private BigDecimal coverage;
    private BigDecimal temporalCoverage;
    private List<PmcDataDto> points;
}
