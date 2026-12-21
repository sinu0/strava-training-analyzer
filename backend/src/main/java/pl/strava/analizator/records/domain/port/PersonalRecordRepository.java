package pl.strava.analizator.records.domain.port;

import java.util.List;
import java.util.UUID;

import pl.strava.analizator.records.domain.PersonalRecord;
import pl.strava.analizator.records.domain.PersonalRecordType;

public interface PersonalRecordRepository {

    List<PersonalRecord> findAll();

    List<PersonalRecord> findByType(PersonalRecordType type);

    List<PersonalRecord> findRecent(int days);

    void save(PersonalRecord record);

    void deleteById(UUID id);

    /** Removes every record immediately (bulk delete), so rows saved afterwards in the same transaction do not clash. */
    void deleteAll();
}
