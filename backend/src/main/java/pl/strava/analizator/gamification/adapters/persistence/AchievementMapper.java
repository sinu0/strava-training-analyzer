package pl.strava.analizator.gamification.adapters.persistence;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import pl.strava.analizator.gamification.domain.Achievement;
import pl.strava.analizator.gamification.domain.AchievementType;
import pl.strava.analizator.gamification.adapters.persistence.AchievementEntity;

@Mapper(componentModel = "spring")
public interface AchievementMapper {

    @Mapping(target = "type",
            expression = "java(entity.getType() != null ? pl.strava.analizator.gamification.domain.AchievementType.valueOf(entity.getType()) : null)")
    Achievement toDomain(AchievementEntity entity);

    @Mapping(target = "type",
            expression = "java(domain.getType() != null ? domain.getType().name() : null)")
    AchievementEntity toEntity(Achievement domain);
}
