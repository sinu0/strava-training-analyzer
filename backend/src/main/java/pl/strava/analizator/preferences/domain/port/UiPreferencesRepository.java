package pl.strava.analizator.preferences.domain.port;

import java.util.Optional;

import pl.strava.analizator.preferences.domain.UiPreferences;

public interface UiPreferencesRepository {
    Optional<UiPreferences> find();
    UiPreferences save(UiPreferences preferences);
}
