package pl.strava.analizator.infrastructure.web;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.application.StravaSyncService;
import pl.strava.analizator.application.WorkoutEvaluationService;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapDto;
import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapBoundsDto;
import pl.strava.analizator.heatmap.application.dto.HeatmapSegmentDto;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.infrastructure.config.SecurityConfig;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ActivityController.class)
@Import(SecurityConfig.class)
class ActivityControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private StravaSyncService syncService;

    @MockitoBean
    private HeatmapService heatmapService;

    @MockitoBean
    private WorkoutEvaluationService workoutEvaluationService;

    @MockitoBean
    private ActivityRepository activityRepository;

    @MockitoBean
    private ActivityTrainingEffectRepository trainingEffectRepository;

    @MockitoBean
    private AthleteProfileRepository profileRepository;

    @MockitoBean
    private DailySummaryRepository dailySummaryRepository;

    @Test
    void getActivityHeatmap_returnsAggregatedPoints() throws Exception {
        ActivityHeatmapDto heatmap = new ActivityHeatmapDto(
                List.of(new HeatmapSegmentDto(50.05, 19.95, 50.06, 19.96, 2)),
                1,
                1,
                new ActivityHeatmapBoundsDto(49.9, 19.8, 50.2, 20.1),
                12.5,
                2,
                "ready",
                3.2,
                7L,
                0L
        );

        when(heatmapService.summary(true)).thenReturn(heatmap);

        mockMvc.perform(get("/api/activities/heatmap"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.segments", hasSize(1)))
                .andExpect(jsonPath("$.segments[0].lat1", is(50.05)))
                .andExpect(jsonPath("$.routeCount", is(1)))
                .andExpect(jsonPath("$.maxCount", is(2)))
                .andExpect(jsonPath("$.bounds.north", is(50.2)));
    }

}
