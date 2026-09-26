package pl.strava.analizator.application.dto;

import java.util.List;
import java.util.UUID;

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
public class RideCardiacCostDto {
    private UUID activityId;
    /** Mean HR minus the HR the previous weeks' model expects for the ridden power (bpm; negative = cheaper). */
    private Double residualBpm;
    /** Cardiac cost by cumulative work: rising values = fading durability (Maunder et al. 2021). */
    @Builder.Default
    private List<DurabilityBinDto> durability = List.of();
    private String modelVersion;
}
