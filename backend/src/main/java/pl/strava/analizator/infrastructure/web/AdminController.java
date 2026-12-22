package pl.strava.analizator.infrastructure.web;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.StravaConfigPort;
import pl.strava.analizator.application.dto.StravaConfigDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.weather.application.WeatherCacheService;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private static final Logger log = LoggerFactory.getLogger(AdminController.class);

    private final StravaConfigPort stravaConfigProvider;
    private final WeatherCacheService weatherCacheService;
    private final HeatmapService heatmapService;

    @GetMapping("/strava-config")
    public ResponseEntity<StravaConfigDto> getStravaConfig() {
        return ResponseEntity.ok(stravaConfigProvider.getCurrentConfig());
    }

    @PutMapping("/strava-config")
    public ResponseEntity<StravaConfigDto> updateStravaConfig(
            @RequestBody pl.strava.analizator.application.dto.StravaConfigUpdateRequest body) {
        stravaConfigProvider.saveConfig(body.getClientId(), body.getClientSecret(), body.getRedirectUri());
        return ResponseEntity.ok(stravaConfigProvider.getCurrentConfig());
    }

    @DeleteMapping("/strava-config")
    public ResponseEntity<StravaConfigDto> resetStravaConfig() {
        stravaConfigProvider.clearConfig();
        return ResponseEntity.ok(stravaConfigProvider.getCurrentConfig());
    }

    @GetMapping("/weather-job-status")
    public ResponseEntity<WeatherCacheService.JobStatus> getWeatherJobStatus() {
        return ResponseEntity.ok(weatherCacheService.getLastJobStatus());
    }

    @PostMapping("/heatmap/rebuild")
    public ResponseEntity<Map<String, String>> rebuildHeatmap() {
        if (heatmapService.isRunning()) {
            throw new IllegalStateException(Lang.of("Mapa cieplna jest już przebudowywana.", "The heatmap is already being rebuilt."));
        }
        heatmapService.rebuildAll(); // async
        return ResponseEntity.ok(Map.of("status", "ok", "message", "Heatmap rebuild started"));
    }
}
