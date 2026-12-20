package pl.strava.analizator.domain.port;

import java.util.List;
import java.util.Optional;

import pl.strava.analizator.domain.state.DailyTrainingState;

public interface TrainingStateRepository {

    void replaceAll(List<DailyTrainingState> states, String version);

    Optional<DailyTrainingState> findLatest();
}
