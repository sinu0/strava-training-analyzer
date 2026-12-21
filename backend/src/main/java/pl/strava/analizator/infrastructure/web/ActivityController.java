package pl.strava.analizator.infrastructure.web;


import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapDto;

@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
public class ActivityController {

    private final HeatmapService heatmapService;

    @GetMapping("/heatmap")
    public ResponseEntity<ActivityHeatmapDto> getActivityHeatmap(
            @RequestParam(defaultValue = "true") boolean includeSegments) {
        return ResponseEntity.ok(heatmapService.summary(includeSegments));
    }

}
