package pl.strava.analizator.ai.domain;

import java.util.Collection;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/** The app's codes in Polish words: a model given THRESHOLD writes "trening threshold". An unknown code is left out. */
public final class PolishNames {

    private static final Map<String, String> SESSIONS = Map.of(
            "RECOVERY", "regeneracja", "ENDURANCE", "wytrzymałość", "TEMPO", "tempo",
            "SWEET_SPOT", "sweet spot (tuż pod progiem)", "THRESHOLD", "próg", "VO2MAX", "VO2max",
            "ANAEROBIC", "wysiłek beztlenowy", "SPRINT", "sprint", "REST", "odpoczynek");

    private static final Map<String, String> STATES = Map.of(
            "NEUTRAL", "neutralny",
            "POSITIVE_ADAPTATION", "organizm się adaptuje",
            "OVERREACHING_SUSPECTED", "możliwe przeciążenie",
            "ACUTE_FATIGUE", "ostre zmęczenie",
            "LOWER_HR_UNCONFIRMED", "niższe tętno przy tej samej mocy, bez potwierdzenia w odczuciach");

    private static final Map<String, String> REASONS = Map.of(
            "CARDIAC_COST_UP", "tętno przy tej samej mocy rośnie", "CARDIAC_COST_DOWN", "tętno przy tej samej mocy spada",
            "RPE_UP", "jazdy odczuwane ciężej niż zwykle", "RPE_DOWN", "jazdy odczuwane lżej niż zwykle",
            "FORM_UP", "forma rośnie", "FORM_DOWN", "forma spada",
            "WELLNESS_UP", "samopoczucie lepsze", "WELLNESS_DOWN", "samopoczucie gorsze",
            "RESTING_HR_UP", "tętno spoczynkowe wyższe", "RESTING_HR_DOWN", "tętno spoczynkowe niższe");

    private static final Map<String, String> FORM_CLASSES = Map.of("GOOD", "dobra", "NORMAL", "normalna", "BAD", "słaba");

    private PolishNames() {
    }

    public static String session(String code) {
        return code == null ? null : SESSIONS.get(code);
    }

    public static String state(Enum<?> code) {
        return STATES.get(code.name());
    }

    public static String formClass(Enum<?> code) {
        return code == null ? null : FORM_CLASSES.get(code.name());
    }

    public static String reasons(Collection<String> codes) {
        String names = codes == null ? "" : codes.stream().map(REASONS::get).filter(Objects::nonNull).collect(Collectors.joining(", "));
        return names.isEmpty() ? null : names;
    }
}
