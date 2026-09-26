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
public class HrModelHistoryDto {
    private String modelVersion;
    /** HRmax used for the % HRmax markers (profile value, else the highest 30 s mean seen). */
    private Double hrMax;
    @Builder.Default
    private List<HrModelDayDto> days = List.of();
    /** Null until the trusted period has enough fitted days. */
    private HrModelReferenceDto reference;
}
