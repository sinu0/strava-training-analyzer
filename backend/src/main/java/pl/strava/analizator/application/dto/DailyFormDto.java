package pl.strava.analizator.application.dto;

import java.time.LocalDate;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DailyFormDto {
    private LocalDate date;
    /** GOOD, NORMAL, BAD or UNKNOWN. */
    private String formClass;
    /** Performance vs the model's expectation, in percent (null = not enough data). */
    private Double formIndexPct;
    /** Recent norm (weighted mean of the previous ~90 days), in percent. */
    private Double trendPct;
    /** formIndex - trend, in percentage points. */
    private Double deviationPct;
    private Double zScore;
    /** 0..1, grows with the number of compared efforts. */
    private double confidence;
    private int activityCount;
    private int effortCount;
}
