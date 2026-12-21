package pl.strava.analizator.quality.application.dto;

import java.time.LocalDate;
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
public class SensorPeriodDto {
    private UUID id;
    /** POWER or HR. */
    private String sensor;
    private LocalDate from;
    /** Inclusive; null = open-ended. */
    private LocalDate to;
    /** TRUSTED, SUSPECT or UNTRUSTED. */
    private String trust;
    /** Stricter anomaly detection (suspected meter failure). */
    private boolean strict;
    /** ACTIVE, PROPOSED (detected, waiting for confirmation) or REJECTED. */
    private String status;
    /** USER or DETECTED. */
    private String source;
    private String note;
}
