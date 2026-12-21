package pl.strava.analizator.weight.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.weight.domain.WeightGoal;
import pl.strava.analizator.weight.domain.WeightRecord;

public interface WeightRepository {

    WeightRecord save(WeightRecord record);

    Optional<WeightRecord> findByDate(LocalDate date);

    List<WeightRecord> findAllOrderByDate();

    List<WeightRecord> findByDateRange(LocalDate from, LocalDate to);

    Optional<WeightRecord> findLatest();

    void deleteById(UUID id);

    Optional<WeightGoal> findActiveGoal();

    WeightGoal saveGoal(WeightGoal goal);

    void deleteGoal(UUID id);
}
