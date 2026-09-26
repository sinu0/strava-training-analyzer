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
public class BlockAssociationDto {
    private String feature;
    /** Spearman rank correlation with the fitness change; null with fewer than 6 blocks. */
    private Double rho;
    private Double ciLow;
    private Double ciHigh;
    private Integer blocks;
}
