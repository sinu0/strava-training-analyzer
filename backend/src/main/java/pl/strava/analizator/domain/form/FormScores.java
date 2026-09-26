package pl.strava.analizator.domain.form;

import java.util.List;

public record FormScores(List<ActivityFormScore> activities, List<DailyFormScore> days) {
}
