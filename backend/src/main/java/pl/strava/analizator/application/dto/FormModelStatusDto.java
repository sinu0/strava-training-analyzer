package pl.strava.analizator.application.dto;

import java.time.Instant;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FormModelStatusDto {
    /** ML module switched on (ML_ENABLED). */
    private boolean enabled;
    /** Latest run status: RUNNING, COMPLETED, FAILED or null when never trained. */
    private String status;
    private String modelVersion;
    private Instant startedAt;
    private Instant completedAt;
    private Integer rowCount;
    private String errorMessage;
    /** Metrics of the latest completed run. */
    private Instant trainedAt;
    @Builder.Default
    private List<FormTargetMetricsDto> targets = List.of();
    private ProcessingJobDto activeJob;
}
