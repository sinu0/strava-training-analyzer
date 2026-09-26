package pl.strava.analizator.application.dto;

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
public class TrainingBlocksDto {
    private Integer blockDays;
    private Integer minBlocks;
    @Builder.Default
    private List<TrainingBlockDto> blocks = List.of();
    @Builder.Default
    private List<BlockAssociationDto> associations = List.of();
}
