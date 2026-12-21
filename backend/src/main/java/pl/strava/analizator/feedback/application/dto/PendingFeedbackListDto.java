package pl.strava.analizator.feedback.application.dto;

import java.time.LocalDate;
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
public class PendingFeedbackListDto {
    /** RPE is required for activities from this date on (older ones are never forced). */
    private LocalDate requiredFrom;
    @Builder.Default
    private List<PendingFeedbackDto> items = List.of();
}
