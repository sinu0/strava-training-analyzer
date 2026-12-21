package pl.strava.analizator.preferences.adapters.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import pl.strava.analizator.preferences.adapters.persistence.UiPreferencesEntity;

public interface UiPreferencesJpaRepository extends JpaRepository<UiPreferencesEntity, Short> {
}
