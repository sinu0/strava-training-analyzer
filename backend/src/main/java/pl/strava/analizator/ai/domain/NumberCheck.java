package pl.strava.analizator.ai.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;

/** Finds numbers in an answer that the facts do not contain, i.e. invented or miscalculated ones. */
public final class NumberCheck {

    private static final Pattern NUMBER = Pattern.compile("(\\d+):(\\d{2})(?!\\d)|\\d+(?:[.,]\\d+)?");
    /** "Z2", "strefa 2", "strefie Z2": names of zones, not quantities. */
    private static final Pattern ZONE = Pattern.compile("\\b(?:Z|stref\\p{L}*\\s+Z?)\\d\\b(?:\\s*[-–]\\s*Z?\\d\\b)?", Pattern.CASE_INSENSITIVE);

    private NumberCheck() {
    }

    public static List<String> unsupported(String answer, String facts) {
        List<Double> known = known(facts);
        return NUMBER.matcher(ZONE.matcher(answer).replaceAll("")).results()
                .filter(number -> known.stream().noneMatch(fact -> matches(number, fact)))
                .map(MatchResult::group).toList();
    }

    private static List<Double> known(String facts) {
        List<Double> known = new ArrayList<>();
        for (String line : facts.split("\n")) {
            boolean minutes = line.contains("(min)");
            NUMBER.matcher(line).results().forEach(number -> {
                double value = value(number);
                known.add(value);
                if (minutes) known.add(value / 60); // "4 godziny" for 243 min
                if (value % 1 != 0 && value <= 1.5) known.add(value * 100); // "78 %" for IF 0.78
            });
        }
        return known;
    }

    private static boolean matches(MatchResult number, double fact) {
        double value = value(number);
        if (number.group(1) != null) return Math.abs(fact - value) < 1.0 / 60;
        int separator = Math.max(number.group().indexOf('.'), number.group().indexOf(','));
        double scale = Math.pow(10, separator < 0 ? 0 : number.group().length() - separator - 1);
        boolean rounded = Math.abs(Math.round(fact * scale) / scale - value) < 1e-9;
        boolean aboutTens = separator < 0 && value >= 50 && value % 10 == 0 && Math.round(fact / 10) * 10 == value;
        return rounded || aboutTens;
    }

    private static double value(MatchResult number) {
        return number.group(1) != null
                ? Integer.parseInt(number.group(1)) + Integer.parseInt(number.group(2)) / 60.0
                : Double.parseDouble(number.group().replace(',', '.'));
    }
}
