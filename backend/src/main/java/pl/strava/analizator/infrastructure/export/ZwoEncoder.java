package pl.strava.analizator.infrastructure.export;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;

/**
 * Encodes a workout template as Zwift .zwo XML format.
 * ZWO is widely supported by Zwift, TrainerRoad, Wahoo SYSTM, and other training platforms.
 */
public final class ZwoEncoder {

    private static final int DEFAULT_DURATION = 300;
    private static final int DEFAULT_REPEAT = 1;

    private ZwoEncoder() {
    }

    public static byte[] encode(WorkoutTemplate template) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<workout_file>\n");
        sb.append("    <author>StravaAnalizator</author>\n");
        sb.append("    <name>").append(escapeXml(template.getName())).append("</name>\n");
        sb.append("    <description>").append(escapeXml(safeString(template.getDescription()))).append("</description>\n");
        sb.append("    <sportType>bike</sportType>\n");
        sb.append("    <workout>\n");

        for (WorkoutStep step : safeSteps(template.getSteps())) {
            encodeStep(sb, step);
        }

        sb.append("    </workout>\n");
        sb.append("</workout_file>\n");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    /** Zwift needs a length; an open step (lap button, free ride without one) gets an hour the rider skips out of. */
    private static final int OPEN_STEP_SEC = 3600;

    private static void encodeStep(StringBuilder sb, WorkoutStep step) {
        String type = step.getType() != null ? step.getType().toLowerCase(Locale.ROOT) : "steady";
        if ("interval".equals(type) && (step.getRepeat() != null || step.getOnDurationSec() != null)) {
            encodeInterval(sb, step);
            return;
        }
        boolean open = isOpen(step.getDurationType()) || step.getDurationSec() == null;
        Integer power = target(step.getPowerPctFtpLow(), step.getPowerPctFtpHigh());
        if (open || power == null || "freeride".equals(type)) {
            // ERG needs a power target: heart-rate or target-less steps ride free, with the target as a cue
            element(sb, "FreeRide", "Duration=\"" + (open ? OPEN_STEP_SEC : step.getDurationSec()) + "\"" + cadence(step.getCadenceRpmLow(), step.getCadenceRpmHigh(), "Cadence"),
                    cues(step.getInstructions(), hrCue(step.getHeartRateBpmLow(), step.getHeartRateBpmHigh()), open ? Lang.of("Krok otwarty: przejdź dalej, gdy skończysz", "Open step: move on when you are done") : null));
            return;
        }
        int duration = step.getDurationSec();
        int low = step.getPowerPctFtpLow() != null ? step.getPowerPctFtpLow() : power;
        int high = step.getPowerPctFtpHigh() != null ? step.getPowerPctFtpHigh() : power;
        String cad = cadence(step.getCadenceRpmLow(), step.getCadenceRpmHigh(), "Cadence");
        String attrs = switch (type) {
            // Zwift reads PowerLow → PowerHigh as start → end: a cooldown starts high (as the player rides it)
            case "cooldown" -> String.format(Locale.US, "Duration=\"%d\" PowerLow=\"%.2f\" PowerHigh=\"%.2f\"", duration, high / 100.0, low / 100.0);
            case "warmup", "ramp" -> String.format(Locale.US, "Duration=\"%d\" PowerLow=\"%.2f\" PowerHigh=\"%.2f\"", duration, low / 100.0, high / 100.0);
            // a range is ridden at its middle, as in the player
            default -> String.format(Locale.US, "Duration=\"%d\" Power=\"%.2f\"", duration, power / 100.0);
        };
        String tag = switch (type) {
            case "cooldown" -> "Cooldown";
            case "warmup" -> "Warmup";
            case "ramp" -> "Ramp";
            default -> "SteadyState";
        };
        element(sb, tag, attrs + cad, cues(step.getInstructions()));
    }

    private static void encodeInterval(StringBuilder sb, WorkoutStep step) {
        int repeat = Math.max(1, safeInt(step.getRepeat(), DEFAULT_REPEAT));
        Integer onPower = target(step.getOnPowerPctFtpLow(), step.getOnPowerPctFtpHigh());
        Integer offPower = target(step.getOffPowerPctFtpLow(), step.getOffPowerPctFtpHigh());
        int on = safeInt(step.getOnDurationSec(), DEFAULT_DURATION);
        int off = step.getOffDurationSec() != null ? Math.max(0, step.getOffDurationSec()) : 0; // no rest is no rest
        if (onPower == null) {
            // heart-rate intervals: free-ride blocks with the targets as cues
            for (int r = 0; r < repeat; r++) {
                element(sb, "FreeRide", "Duration=\"" + on + "\"", cues(r == 0 ? step.getInstructions() : null,
                        hrCue(step.getOnHeartRateBpmLow(), step.getOnHeartRateBpmHigh())));
                if (off > 0) {
                    element(sb, "FreeRide", "Duration=\"" + off + "\"", cues(hrCue(step.getOffHeartRateBpmLow(), step.getOffHeartRateBpmHigh())));
                }
            }
            return;
        }
        String cad = cadence(step.getOnCadenceRpmLow(), step.getOnCadenceRpmHigh(), "Cadence")
                + cadence(step.getOffCadenceRpmLow(), step.getOffCadenceRpmHigh(), "CadenceResting");
        if (off == 0) {
            element(sb, "SteadyState", String.format(Locale.US, "Duration=\"%d\" Power=\"%.2f\"", on * repeat, onPower / 100.0)
                    + cadence(step.getOnCadenceRpmLow(), step.getOnCadenceRpmHigh(), "Cadence"), cues(step.getInstructions()));
            return;
        }
        element(sb, "IntervalsT", String.format(Locale.US,
                "Repeat=\"%d\" OnDuration=\"%d\" OffDuration=\"%d\" OnPower=\"%.2f\" OffPower=\"%.2f\"",
                repeat, on, off, onPower / 100.0, (offPower != null ? offPower : 50) / 100.0) + cad, cues(step.getInstructions()));
    }

    private static boolean isOpen(String durationType) {
        return durationType != null && (durationType.equalsIgnoreCase("OPEN") || durationType.equalsIgnoreCase("LAP_BUTTON"));
    }

    /** The middle of a range, or its one known end. */
    private static Integer target(Integer low, Integer high) {
        if (low != null && high != null) return Math.round((low + high) / 2f);
        return low != null ? low : high;
    }

    private static String cadence(Integer low, Integer high, String attribute) {
        Integer rpm = target(low, high);
        return rpm == null ? "" : " " + attribute + "=\"" + rpm + "\"";
    }

    private static String hrCue(Integer low, Integer high) {
        if (low == null && high == null) return null;
        return Lang.of("Tętno ", "Heart rate ") + (low != null && high != null ? low + "–" + high : low != null ? "≥ " + low : "≤ " + high) + " bpm";
    }

    private static List<String> cues(String... texts) {
        return java.util.Arrays.stream(texts).filter(t -> t != null && !t.isBlank()).toList();
    }

    /** A step with its cues nested inside, where Zwift reads them. */
    private static void element(StringBuilder sb, String tag, String attributes, List<String> cues) {
        sb.append("        <").append(tag).append(' ').append(attributes);
        if (cues.isEmpty()) {
            sb.append(" />\n");
            return;
        }
        sb.append(">\n");
        for (int i = 0; i < cues.size(); i++) {
            sb.append("            <textevent timeoffset=\"").append(i * 10).append("\" message=\"")
                    .append(escapeXml(cues.get(i))).append("\" />\n");
        }
        sb.append("        </").append(tag).append(">\n");
    }

    private static int safeInt(Integer value, int fallback) {
        return value != null ? value : fallback;
    }

    private static String safeString(String value) {
        return value != null ? value : "";
    }

    private static List<WorkoutStep> safeSteps(List<WorkoutStep> steps) {
        return steps != null ? steps : List.of();
    }

    private static String escapeXml(String text) {
        if (text == null) return "";
        return text.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("\n", "&#10;")
                .replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]", ""); // not allowed in XML 1.0
    }
}
