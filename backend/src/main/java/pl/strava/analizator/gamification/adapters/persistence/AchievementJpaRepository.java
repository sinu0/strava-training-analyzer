package pl.strava.analizator.gamification.adapters.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import pl.strava.analizator.gamification.adapters.persistence.AchievementEntity;

public interface AchievementJpaRepository extends JpaRepository<AchievementEntity, String> {
}
