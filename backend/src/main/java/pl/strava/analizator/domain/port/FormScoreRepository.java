package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.domain.form.ActivityFormScore;
import pl.strava.analizator.domain.form.DailyFormScore;
import pl.strava.analizator.domain.form.EffortForm;
import pl.strava.analizator.domain.form.FormModelRun;

public interface FormScoreRepository {

    FormModelRun saveRun(FormModelRun run);

    Optional<FormModelRun> findLatestRun(String modelKind);

    Optional<FormModelRun> findLatestCompletedRun(String modelKind);

    /** Replaces all stored form scores with the output of {@code runId}. */
    void replaceScores(UUID runId, List<EffortForm> efforts, List<ActivityFormScore> activities, List<DailyFormScore> days);

    Optional<ActivityFormScore> findActivityScore(UUID activityId);

    List<EffortForm> findEffortForms(UUID activityId);

    List<ActivityFormScore> findActivityScores(LocalDate from, LocalDate to);

    List<DailyFormScore> findDailyScores(LocalDate from, LocalDate to);
}
