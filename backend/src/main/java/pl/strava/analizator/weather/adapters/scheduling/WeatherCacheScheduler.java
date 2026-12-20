package pl.strava.analizator.weather.adapters.scheduling;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.weather.application.WeatherCacheService;

@Component
@RequiredArgsConstructor
public class WeatherCacheScheduler {

    private final WeatherCacheService cacheService;

    /** 06:00 and 18:00 daily. */
    @Scheduled(cron = "0 0 6,18 * * *")
    public void refreshWeatherCache() {
        cacheService.refreshAll();
    }
}
