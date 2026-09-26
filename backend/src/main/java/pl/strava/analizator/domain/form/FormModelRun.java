package pl.strava.analizator.domain.form;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder(toBuilder = true)
public class FormModelRun {

    public static final String KIND_DAY_FORM = "DAY_FORM";

    private UUID id;
    private String modelKind;
    private String modelVersion;
    private String status;
    private Instant startedAt;
    private Instant completedAt;
    private String trainingFingerprint;
    private int rowCount;
    private Map<String, Object> metrics;
    private String errorMessage;
}
