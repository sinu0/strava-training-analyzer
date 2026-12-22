package pl.strava.analizator.application.dto;

import pl.strava.analizator.domain.model.DataAvailability;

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
public class ReadinessDto {

    private DataAvailability availability;
    private Integer score;        // 0-100; null when load inputs are unavailable
    private Double tsb;
    private Double ctl;
    private Double atl;
    private ReadinessHealthSignalsDto healthSignals;
    private ReadinessCheckInDto checkIn;
}
