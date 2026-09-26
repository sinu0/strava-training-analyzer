package pl.strava.analizator.application.dto;

import java.time.LocalDate;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ActivityFormSummaryDto {
    private UUID activityId;
    private String activityName;
    private LocalDate date;
    private String formClass;
    private Double formIndexPct;
    private Double trendPct;
    private Double deviationPct;
    private Double zScore;
    private double confidence;
    private int effortCount;
}
