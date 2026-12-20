package pl.strava.analizator.application.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class AutoSyncConfigRequest {
    private Integer intervalMinutes;
}
