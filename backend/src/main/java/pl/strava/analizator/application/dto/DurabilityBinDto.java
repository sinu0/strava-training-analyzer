package pl.strava.analizator.application.dto;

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
public class DurabilityBinDto {
    private Integer fromKj;
    /** Null = open-ended. */
    private Integer toKj;
    private Double residualBpm;
    private Double minutes;
}
