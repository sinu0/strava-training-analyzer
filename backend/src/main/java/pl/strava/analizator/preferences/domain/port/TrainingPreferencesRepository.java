package pl.strava.analizator.preferences.domain.port;

import java.util.Optional;
import pl.strava.analizator.preferences.domain.TrainingPreferences;

public interface TrainingPreferencesRepository {
    Optional<TrainingPreferences> find();
    TrainingPreferences save(TrainingPreferences preferences);
}
