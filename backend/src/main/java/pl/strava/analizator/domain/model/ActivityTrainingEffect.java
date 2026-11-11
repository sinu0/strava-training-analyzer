package pl.strava.analizator.domain.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder(toBuilder = true)
@AllArgsConstructor
public class ActivityTrainingEffect {

    private UUID id;
    private UUID activityId;
    /** null without power and FTP */
    private Integer trainingScore;
    private BigDecimal aerobicTe;
    private BigDecimal anaerobicTe;
    private String aerobicLabel;
    private String anaerobicLabel;
    private String primaryBenefit;
    private String secondaryBenefit;
    /** null without power and FTP */
    private Integer recoveryTimeHours;
    private Integer qualityScore;
    private Instant calculatedAt;
    private String dataQuality;
    private Map<String, Object> details;
}
