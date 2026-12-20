package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.Map;

/** Walk-forward forecast of the next session's cardiac cost from daily load (ML sidecar). */
public interface ForecastPort {

    /**
     * @param dailyTss  training stress per day; a null value is a ride day with unknown TSS (not 0), an absent day is rest
     * @param dailySrpe session-RPE load per day (includes strength sessions)
     * @param targets   session cardiac cost (bpm) per ride day
     * @return raw result: algorithms (mae, n), champion, trusted, next {date, value}
     */
    Map<String, Object> forecast(Map<LocalDate, Double> dailyTss, Map<LocalDate, Double> dailySrpe,
                                 Map<LocalDate, Double> targets);
}
