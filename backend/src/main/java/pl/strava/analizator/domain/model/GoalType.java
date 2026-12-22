package pl.strava.analizator.domain.model;

import pl.strava.analizator.domain.i18n.Lang;

/** Training goal kinds. Constant names are the wire/stored values; labels are shown in decision reasons. */
public enum GoalType {
    FTP("rozwój FTP", "FTP gains"), ENDURANCE("wytrzymałość", "endurance"), CONSISTENCY("regularność", "consistency"), EVENT("wydarzenie", "an event");

    private final String polish;
    private final String english;

    GoalType(String polish, String english) {
        this.polish = polish;
        this.english = english;
    }

    public String label() { return Lang.of(polish, english); }
}
