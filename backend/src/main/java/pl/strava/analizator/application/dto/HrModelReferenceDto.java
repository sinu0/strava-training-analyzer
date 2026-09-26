package pl.strava.analizator.application.dto;

import java.time.LocalDate;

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
public class HrModelReferenceDto {
    /** Fixed reference: the first days of the first trusted power-meter period. */
    private LocalDate from;
    private LocalDate to;
    private Integer days;
    private Double powerAt80HrMax;
    private Double hrAt200;
    private Double tauSec;
}
