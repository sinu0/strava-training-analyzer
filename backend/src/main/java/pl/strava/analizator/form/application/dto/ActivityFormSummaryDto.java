package pl.strava.analizator.form.application.dto;

import java.time.LocalDate;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;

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
    /** Deviation in units of the recent day-to-day spread (|z| >= 1 = clearly better/worse). */
    @JsonProperty("zScore")
    @Getter(onMethod_ = @JsonProperty("zScore"))
    private Double zScore;
    private double confidence;
    private int effortCount;
    /** First rides after a break of more than 28 days: compared with a fresh norm, not the old one. */
    private boolean afterBreak;
}
