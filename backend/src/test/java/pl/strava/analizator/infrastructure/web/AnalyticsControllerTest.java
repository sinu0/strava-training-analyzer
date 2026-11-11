package pl.strava.analizator.infrastructure.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.application.AnalyticsService;
import pl.strava.analizator.application.BlockHealthService;
import pl.strava.analizator.application.dto.BlockHealthDto;
import pl.strava.analizator.application.dto.PmcDataDto;
import pl.strava.analizator.application.dto.DurabilityInsightDto;
import pl.strava.analizator.application.dto.DurabilityWorkoutDto;
import pl.strava.analizator.application.dto.PowerCurveDto;
import pl.strava.analizator.application.dto.ProgressionLevelDto;
import pl.strava.analizator.application.dto.ReadinessCheckInDto;
import pl.strava.analizator.application.dto.ReadinessDto;
import pl.strava.analizator.application.dto.ReadinessHealthSignalsDto;
import pl.strava.analizator.application.dto.ReadinessSessionVariantDto;
import pl.strava.analizator.application.dto.ReadinessWindowDto;
import pl.strava.analizator.application.dto.WeeklyMmpDto;
import pl.strava.analizator.application.dto.WeeklySummaryDto;
import pl.strava.analizator.application.dto.ZoneDistributionDto;
import pl.strava.analizator.infrastructure.config.SecurityConfig;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AnalyticsController.class)
@Import(SecurityConfig.class)
class AnalyticsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AnalyticsService analyticsService;
    @MockitoBean
    private BlockHealthService blockHealthService;

    @Test
    void weeklyMmp_returnsSeries() throws Exception {
        LocalDate from = LocalDate.of(2024, 1, 1);
        LocalDate to = LocalDate.of(2024, 3, 31);

        when(analyticsService.getWeeklyMmp(from, to))
                .thenReturn(List.of(
                        new WeeklyMmpDto("2024-W01", LocalDate.of(2024, 1, 1), Map.of("5min", 320, "20min", 280))
                ));

        mockMvc.perform(get("/api/analytics/weekly-mmp")
                        .param("from", "2024-01-01")
                        .param("to", "2024-03-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].weekLabel", is("2024-W01")))
                .andExpect(jsonPath("$[0].bestEfforts.5min", is(320)));
    }

    @Test
    void weekly_returnsWeeklySummaries() throws Exception {
        when(analyticsService.getWeeklySummaries(8))
                .thenReturn(List.of(WeeklySummaryDto.builder()
                        .weekStart(LocalDate.of(2024, 5, 27))
                        .activityCount(3)
                        .totalDistanceM(BigDecimal.valueOf(120000))
                        .totalTimeSec(10800)
                        .totalElevationM(BigDecimal.valueOf(1500))
                        .totalTss(BigDecimal.valueOf(250))
                        .build()));

        mockMvc.perform(get("/api/analytics/weekly").param("weeks", "8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].activityCount", is(3)));
    }

    @Test
    void readiness_returnsDayTypeFields() throws Exception {
        when(analyticsService.getReadiness()).thenReturn(ReadinessDto.builder()
                .score(38)
                .level("zmęczenie")
                .tsb(-18.0)
                .ctl(70.0)
                .atl(84.0)
                .description("Umiarkowana gotowość, lżejszy trening lub aktywny odpoczynek")
                .dayType("ENDURANCE")
                .dayLabel("Tlen")
                .dayFocus("Najlepszy będzie spokojny trening tlenowy z kontrolą obciążenia.")
                .sessionVariants(List.of(
                        ReadinessSessionVariantDto.builder()
                                .title("Krótki tlen")
                                .durationMinutes(45)
                                .targetPower("60-70% FTP")
                                .targetTss(35)
                                .fuelingHint("30-45 g węgli/h")
                                .recoveryHint("20-30 g białka po treningu")
                                .build()))
                .tomorrowHint("Jutro nadal spokojnie albo wejście w tempo, jeśli noga będzie świeża.")
                .bestQualityWindowLabel("Jutro")
                .qualityWindowSummary("Najlepsze okno jakości wypada jutro, jeśli dziś utrzymasz kontrolę obciążenia.")
                .qualityWindows(List.of(
                        ReadinessWindowDto.builder()
                                .date(LocalDate.of(2025, 1, 6))
                                .label("Dziś")
                                .score(38)
                                .recommendation("CONTROLLED")
                                .focus("Trzymaj spokojny tlen.")
                                .build(),
                        ReadinessWindowDto.builder()
                                .date(LocalDate.of(2025, 1, 7))
                                .label("Jutro")
                                .score(52)
                                .recommendation("BEST_QUALITY")
                                .focus("Najlepsze okno na jakościowy bodziec.")
                                .build()))
                .healthSignals(ReadinessHealthSignalsDto.builder()
                        .sourceDate(LocalDate.of(2025, 1, 6))
                        .sleepScore((short) 78)
                        .bodyBattery((short) 62)
                        .restingHrBpm((short) 51)
                        .scoreAdjustment(4)
                        .build())
                .checkIn(ReadinessCheckInDto.builder()
                        .date(LocalDate.of(2025, 1, 6))
                        .sleepQuality((short) 5)
                        .legFreshness((short) 3)
                        .motivation((short) 5)
                        .soreness((short) 1)
                        .scoreAdjustment(14)
                        .build())
                .build());

        mockMvc.perform(get("/api/analytics/readiness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dayType", is("ENDURANCE")))
                .andExpect(jsonPath("$.dayLabel", is("Tlen")))
                .andExpect(jsonPath("$.sessionVariants[0].durationMinutes", is(45)))
                .andExpect(jsonPath("$.sessionVariants[0].fuelingHint", is("30-45 g węgli/h")))
                .andExpect(jsonPath("$.sessionVariants[0].recoveryHint", is("20-30 g białka po treningu")))
                .andExpect(jsonPath("$.tomorrowHint", is("Jutro nadal spokojnie albo wejście w tempo, jeśli noga będzie świeża.")))
                .andExpect(jsonPath("$.bestQualityWindowLabel", is("Jutro")))
                .andExpect(jsonPath("$.qualityWindows[1].recommendation", is("BEST_QUALITY")))
                .andExpect(jsonPath("$.healthSignals.sleepScore", is(78)))
                .andExpect(jsonPath("$.checkIn.scoreAdjustment", is(14)));
    }

    @Test
    void readinessCheckIn_updatesReadiness() throws Exception {
        when(analyticsService.saveReadinessCheckIn(any())).thenReturn(ReadinessDto.builder()
                .score(61)
                .level("dobra")
                .tsb(-6.0)
                .ctl(68.0)
                .atl(74.0)
                .description("Check-in podnosi gotowość mimo lekkiego zmęczenia.")
                .dayType("TEMPO")
                .dayLabel("Tempo")
                .build());

        mockMvc.perform(post("/api/analytics/readiness/check-in")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sleepQuality": 5,
                                  "legFreshness": 4,
                                  "motivation": 5,
                                  "soreness": 2
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score", is(61)))
                .andExpect(jsonPath("$.dayType", is("TEMPO")));
    }

}
