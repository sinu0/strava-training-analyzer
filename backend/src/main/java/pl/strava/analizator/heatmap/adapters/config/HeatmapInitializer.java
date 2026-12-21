package pl.strava.analizator.heatmap.adapters.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import pl.strava.analizator.heatmap.application.HeatmapService;

/** Loads the heatmap track cache into memory and builds pending tracks in the background. */
@Component
@RequiredArgsConstructor
public class HeatmapInitializer implements ApplicationRunner {

    private final HeatmapService heatmapService;

    @Override
    public void run(ApplicationArguments args) {
        heatmapService.refreshAsync();
    }
}
