package pl.strava.analizator.feedback.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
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
public class PendingFeedbackDto {
    private UUID activityId;
    private String name;
    private String sportType;
    private OffsetDateTime startedAt;
    private Integer movingTimeSec;
    private BigDecimal distanceM;
}
