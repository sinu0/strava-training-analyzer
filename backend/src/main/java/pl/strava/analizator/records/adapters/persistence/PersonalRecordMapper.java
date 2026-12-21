package pl.strava.analizator.records.adapters.persistence;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import pl.strava.analizator.records.domain.PersonalRecord;
import pl.strava.analizator.records.adapters.persistence.PersonalRecordEntity;

@Mapper(componentModel = "spring")
public interface PersonalRecordMapper {

    @Mapping(target = "recordType",
            expression = "java(entity.getRecordType() != null ? pl.strava.analizator.records.domain.PersonalRecordType.valueOf(entity.getRecordType()) : null)")
    PersonalRecord toDomain(PersonalRecordEntity entity);

    @Mapping(target = "recordType",
            expression = "java(domain.getRecordType() != null ? domain.getRecordType().name() : null)")
    @Mapping(target = "createdAt", ignore = true)
    PersonalRecordEntity toEntity(PersonalRecord domain);
}
