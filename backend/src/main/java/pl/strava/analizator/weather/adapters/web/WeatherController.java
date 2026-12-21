package pl.strava.analizator.weather.adapters.web;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.weather.application.WeatherCacheService;
import pl.strava.analizator.weather.application.WeatherService;
import pl.strava.analizator.weather.application.dto.WeatherDto;
import pl.strava.analizator.weather.application.dto.WeatherGradientDto;
import pl.strava.analizator.weather.application.dto.WeatherLocationDto;

@RestController
@RequestMapping("/api/weather")
@RequiredArgsConstructor
@lombok.extern.slf4j.Slf4j
public class WeatherController {

    private final WeatherService weatherService;
    private final WeatherCacheService cacheService;

    @GetMapping("/current")
    public ResponseEntity<WeatherDto> getCurrentWeather(
            @RequestParam(defaultValue = "50.06") double lat,
            @RequestParam(defaultValue = "19.94") double lon) {
        return ResponseEntity.ok(weatherService.getCurrentWeather(lat, lon));
    }

    // ===================== GRADIENT (cached data) =====================

    @GetMapping("/gradient")
    public ResponseEntity<WeatherGradientDto> getWeatherGradient(
            @RequestParam String location) {
        return ResponseEntity.ok(weatherService.getWeatherGradient(location));
    }

    @GetMapping("/gradient/point")
    public ResponseEntity<WeatherGradientDto> getWeatherPointGradient(
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(required = false) String label) {
        return ResponseEntity.ok(weatherService.getWeatherPointGradient(lat, lon, label));
    }

    @PostMapping("/gradient/refresh")
    public ResponseEntity<Void> refreshGradient(@RequestParam String location) {
        cacheService.refreshLocation(location);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/gradient/refresh-all")
    public ResponseEntity<Void> refreshAllGradients() {
        cacheService.refreshAll();
        return ResponseEntity.ok().build();
    }

    // ===================== LOCATION MANAGEMENT =====================

    @GetMapping("/locations")
    public ResponseEntity<List<WeatherLocationDto>> getLocations() {
        return ResponseEntity.ok(weatherService.getAllLocations());
    }

    @PostMapping("/locations")
    public ResponseEntity<WeatherLocationDto> addLocation(
            @RequestParam String name,
            @RequestParam double lat,
            @RequestParam double lon) {
        WeatherLocationDto created = weatherService.addLocation(name, lat, lon);
        // the location is saved: a forecast outage leaves it for the scheduled refresh instead of a 500
        try {
            cacheService.refreshLocation(name);
        } catch (RuntimeException e) {
            log.warn("Forecast for new location {} not cached yet: {}", name, e.getMessage());
        }
        return ResponseEntity.ok(created);
    }

    @DeleteMapping("/locations/{name}")
    public ResponseEntity<Void> deleteLocation(@PathVariable String name) {
        weatherService.deleteLocation(name);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/locations/{name}/activate")
    public ResponseEntity<WeatherLocationDto> activateLocation(@PathVariable String name) {
        return ResponseEntity.ok(weatherService.setActiveLocation(name));
    }
}
