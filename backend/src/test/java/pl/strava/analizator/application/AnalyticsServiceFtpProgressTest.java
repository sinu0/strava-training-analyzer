package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.application.dto.FtpProgressDto;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class AnalyticsServiceFtpProgressTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 9, 9);

    private DailyMetricRepository dailyMetricRepository;
    private AthleteProfileRepository athleteProfileRepository;
    private AnalyticsService analyticsService;

    @BeforeEach
    void setUp() {
        dailyMetricRepository = mock(DailyMetricRepository.class);
        athleteProfileRepository = mock(AthleteProfileRepository.class);
        analyticsService = new AnalyticsService(Clock.fixed(Instant.parse("2026-09-09T10:00:00Z"), ZoneOffset.UTC),
                dailyMetricRepository,
                mock(ActivityReadRepository.class),
                mock(ActivityMetricRepository.class),
                athleteProfileRepository,
                mock(DailySummaryRepository.class));
        when(dailyMetricRepository.findNumericSeries(eq(MetricNames.FTP), any())).thenReturn(new TreeMap<>(Map.of(
                TODAY.minusDays(30), BigDecimal.valueOf(250), TODAY, BigDecimal.valueOf(260))));
        when(dailyMetricRepository.findNumericSeries(eq(MetricNames.ESTIMATED_FTP), any())).thenReturn(new TreeMap<>(Map.of(
                TODAY, BigDecimal.valueOf(271.6))));
    }

    @Test
    void ftpProgress_currentIsProfileFtp_andEstimateIsSeparate() {
        when(athleteProfileRepository.findFirst())
                .thenReturn(Optional.of(AthleteProfile.builder().ftpWatts((short) 260).build()));

        FtpProgressDto progress = analyticsService.getFtpProgress(null, null);

        assertThat(progress.getCurrentFtp()).isEqualTo((short) 260);
        assertThat(progress.getEstimatedFtp()).isEqualTo((short) 272);
        assertThat(progress.getHistory()).extracting(FtpProgressDto.FtpPoint::getValue)
                .containsExactly(BigDecimal.valueOf(250), BigDecimal.valueOf(260));
        assertThat(progress.getTrend()).isEqualTo("up");
    }

    @Test
    void ftpProgress_withoutProfileFtp_hasNoCurrentFtp_evenWithAnEstimate() {
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());

        FtpProgressDto progress = analyticsService.getFtpProgress(null, null);

        assertThat(progress.getCurrentFtp()).isNull();
        assertThat(progress.getEstimatedFtp()).isEqualTo((short) 272);
    }
}
