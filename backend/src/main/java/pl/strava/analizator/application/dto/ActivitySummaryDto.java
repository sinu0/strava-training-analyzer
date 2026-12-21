package pl.strava.analizator.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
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
public class ActivitySummaryDto {

    private UUID id;
    private String externalId;
    private String sportType;
    /** Ridden on a trainer or in a virtual world: distance, speed and elevation are not road figures. */
    private boolean indoor;
    private String name;
    private OffsetDateTime startedAt;
    private Integer movingTimeSec;
    private BigDecimal distanceM;
    private BigDecimal elevationGainM;
    private Short avgHeartrate;
    private Boolean deviceWatts;
    private Short avgPowerW;
    private BigDecimal avgSpeedMs;
    private Integer calories;
    private String summaryPolyline;
    private List<String> photoUrls;
    private String primaryBenefit;
    private Integer trainingScore;
    private int segmentCount;
    private int newRecordCount;
}
