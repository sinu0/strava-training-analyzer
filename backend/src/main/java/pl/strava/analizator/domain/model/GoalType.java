package pl.strava.analizator.domain.model;

/** Training goal kinds. Constant names are the wire/stored values; labels are shown in decision reasons. */
public enum GoalType {
    FTP("rozwój FTP"), ENDURANCE("wytrzymałość"), CONSISTENCY("regularność"), EVENT("wydarzenie");

    private final String label;

    GoalType(String label) { this.label = label; }

    public String label() { return label; }
}
