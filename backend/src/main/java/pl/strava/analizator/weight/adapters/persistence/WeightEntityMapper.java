package pl.strava.analizator.weight.adapters.persistence;

import org.mapstruct.Mapper;

import pl.strava.analizator.weight.domain.WeightGoal;
import pl.strava.analizator.weight.domain.WeightRecord;
import pl.strava.analizator.weight.adapters.persistence.WeightGoalEntity;
import pl.strava.analizator.weight.adapters.persistence.WeightHistoryEntity;

@Mapper(componentModel = "spring")
public interface WeightEntityMapper {

    WeightRecord toDomain(WeightHistoryEntity entity);

    WeightHistoryEntity toEntity(WeightRecord domain);

    WeightGoal toGoalDomain(WeightGoalEntity entity);

    WeightGoalEntity toGoalEntity(WeightGoal domain);
}
