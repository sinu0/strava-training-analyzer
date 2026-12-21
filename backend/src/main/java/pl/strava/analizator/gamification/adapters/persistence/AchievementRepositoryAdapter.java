package pl.strava.analizator.gamification.adapters.persistence;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.gamification.domain.Achievement;
import pl.strava.analizator.gamification.domain.port.AchievementRepository;
import pl.strava.analizator.gamification.adapters.persistence.AchievementJpaRepository;
import pl.strava.analizator.gamification.adapters.persistence.AchievementMapper;

@Component
@RequiredArgsConstructor
public class AchievementRepositoryAdapter implements AchievementRepository {

    private final AchievementJpaRepository jpa;
    private final AchievementMapper mapper;

    @Override
    public List<Achievement> findAll() {
        return jpa.findAll().stream().map(mapper::toDomain).toList();
    }

    @Override
    public Optional<Achievement> findById(String id) {
        return jpa.findById(id).map(mapper::toDomain);
    }

    @Override
    public void save(Achievement achievement) {
        jpa.save(mapper.toEntity(achievement));
    }
}
