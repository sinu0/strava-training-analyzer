package pl.strava.analizator.quality.application.dto;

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
public class ActivitySensorQualityDto {
    private UUID activityId;
    private SensorStatusDto power;
    private SensorStatusDto heartRate;
    private PowerCalibrationPointDto calibration;
}
