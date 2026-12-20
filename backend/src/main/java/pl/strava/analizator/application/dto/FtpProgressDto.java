package pl.strava.analizator.application.dto;

import java.math.BigDecimal;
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
public class FtpProgressDto {

    /** The athlete's profile FTP; null when not set (never an estimate). */
    private Short currentFtp;
    /** Power-curve estimate from the last 90 days: a suggestion only, not used for TSS. */
    private Short estimatedFtp;
    private String trend;          // "up", "down", "stagnant"
    private double changePercent;
    private List<FtpPoint> history;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FtpPoint {
        private String date;
        private BigDecimal value;
    }
}
