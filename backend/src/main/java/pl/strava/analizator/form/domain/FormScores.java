package pl.strava.analizator.form.domain;

import java.util.List;

public record FormScores(List<ActivityFormScore> activities, List<DailyFormScore> days) {
}
