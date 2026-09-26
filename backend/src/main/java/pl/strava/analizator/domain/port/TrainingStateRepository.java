package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import pl.strava.analizator.domain.state.DailyTrainingState;

public interface TrainingStateRepository {

    void replaceAll(List<DailyTrainingState> states, String version);

    List<DailyTrainingState> findRange(LocalDate from, LocalDate to);

    Optional<DailyTrainingState> findLatest();
}
