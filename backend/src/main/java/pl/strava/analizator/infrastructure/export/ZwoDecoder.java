package pl.strava.analizator.infrastructure.export;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;

import org.springframework.stereotype.Component;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.ImportedWorkout;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.port.WorkoutFileImporter;

/** Reads Zwift .zwo XML (the inverse of {@link ZwoEncoder}). Power attributes are fractions of FTP. */
@Component
public class ZwoDecoder implements WorkoutFileImporter {

    @Override
    public ImportedWorkout decodeZwo(byte[] file) {
        Element root = parse(file);
        String sport = text(child(root, "sportType"));
        // run workouts use the same tags, but their numbers are fractions of threshold pace, not of FTP
        if (sport != null && !sport.equalsIgnoreCase("bike")) {
            throw new IllegalArgumentException(Lang.of("Można importować tylko treningi rowerowe (ten plik jest dla: " + sport + ").",
                    "Only bike workouts can be imported (this file is for: " + sport + ")."));
        }
        Element workout = child(root, "workout");
        List<WorkoutStep> steps = new ArrayList<>();
        if (workout != null) {
            for (Node n = workout.getFirstChild(); n != null; n = n.getNextSibling()) {
                if (n instanceof Element e) {
                    readElement(e, steps);
                }
            }
        }
        if (steps.isEmpty()) {
            throw new IllegalArgumentException(Lang.of("Plik nie zawiera kroków treningu.", "The file has no workout steps."));
        }
        long total = steps.stream().mapToLong(ZwoDecoder::lengthSec).sum();
        if (total > 2L * MAX_DURATION_SEC) {
            throw new IllegalArgumentException(Lang.of("Trening jest dłuższy niż " + (2 * MAX_DURATION_SEC / 3600) + " godz.",
                    "The workout is longer than " + (2 * MAX_DURATION_SEC / 3600) + " hours."));
        }
        return new ImportedWorkout(text(child(root, "name")), text(child(root, "description")), steps);
    }

    private void readElement(Element e, List<WorkoutStep> steps) {
        String tag = e.getTagName().toLowerCase(Locale.ROOT);
        if (tag.equals("textevent")) { // the encoder writes it after its step; Zwift nests it inside
            appendInstructions(steps, e);
            return;
        }
        WorkoutStep step = switch (tag) {
            case "warmup", "cooldown", "ramp", "steadystate" -> ranged(e, tag);
            case "intervalst" -> interval(e);
            case "freeride", "maxeffort" -> WorkoutStep.builder().type("freeRide").durationType("TIME")
                    .durationSec(intAttr(e, "Duration")).cadenceRpmLow(intAttr(e, "Cadence")).cadenceRpmHigh(intAttr(e, "Cadence")).build();
            default -> null;
        };
        if (step == null) {
            return;
        }
        steps.add(step);
        for (Node n = e.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element c && c.getTagName().equalsIgnoreCase("textevent")) {
                appendInstructions(steps, c);
            }
        }
    }

    private WorkoutStep ranged(Element e, String tag) {
        Integer power = pct(e, "Power");
        Integer low = firstNonNull(pct(e, "PowerLow"), power);
        Integer high = firstNonNull(pct(e, "PowerHigh"), power);
        Integer cadence = intAttr(e, "Cadence");
        Integer start = low != null ? low : high;
        Integer end = high != null ? high : low;
        String type = tag.equals("steadystate") ? "steady" : tag;
        // the player ramps warmup/ramp from low to high and cooldown from high to low; Zwift files give start → end,
        // so a cooldown usually arrives as PowerLow > PowerHigh and a ramp may go down
        if (type.equals("ramp") && start != null && start > end) {
            type = "cooldown";
        }
        if (start != null && start > end) {
            Integer swap = start;
            start = end;
            end = swap;
        }
        return WorkoutStep.builder()
                .type(type)
                .durationType("TIME").durationSec(intAttr(e, "Duration"))
                .powerPctFtpLow(start).powerPctFtpHigh(end)
                .cadenceRpmLow(firstNonNull(intAttr(e, "CadenceLow"), cadence))
                .cadenceRpmHigh(firstNonNull(intAttr(e, "CadenceHigh"), cadence))
                .build();
    }

    private WorkoutStep interval(Element e) {
        Integer on = pct(e, "OnPower");
        Integer off = pct(e, "OffPower");
        Integer onCadence = intAttr(e, "Cadence");
        Integer offCadence = intAttr(e, "CadenceResting");
        return WorkoutStep.builder().type("interval").durationType("TIME")
                .repeat(firstNonNull(intAttr(e, "Repeat"), 1))
                .onDurationSec(intAttr(e, "OnDuration"))
                .onPowerPctFtpLow(firstNonNull(pct(e, "PowerOnLow"), on)).onPowerPctFtpHigh(firstNonNull(pct(e, "PowerOnHigh"), on))
                .onCadenceRpmLow(onCadence).onCadenceRpmHigh(onCadence)
                .offDurationSec(intAttr(e, "OffDuration"))
                .offPowerPctFtpLow(firstNonNull(pct(e, "PowerOffLow"), off)).offPowerPctFtpHigh(firstNonNull(pct(e, "PowerOffHigh"), off))
                .offCadenceRpmLow(offCadence).offCadenceRpmHigh(offCadence)
                .build();
    }

    private void appendInstructions(List<WorkoutStep> steps, Element textEvent) {
        String message = textEvent.getAttribute("message");
        if (steps.isEmpty() || message.isBlank()) {
            return;
        }
        WorkoutStep last = steps.get(steps.size() - 1);
        String joined = last.getInstructions() == null ? message : last.getInstructions() + " " + message;
        steps.set(steps.size() - 1, last.toBuilder().instructions(joined).build());
    }

    private Element parse(byte[] file) {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            // trust boundary: user-supplied XML, so no DTDs and no external entities
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            f.setXIncludeAware(false);
            f.setExpandEntityReferences(false);
            Element root = f.newDocumentBuilder().parse(new ByteArrayInputStream(file)).getDocumentElement();
            if (!root.getTagName().equalsIgnoreCase("workout_file")) {
                throw new IllegalArgumentException(Lang.of("To nie jest plik treningu ZWO.", "Not a ZWO workout file."));
            }
            return root;
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException(Lang.of("Plik nie jest poprawnym plikiem ZWO (XML).", "The file is not valid ZWO (XML) data."), e);
        }
    }

    private static Element child(Element parent, String name) {
        NodeList list = parent.getChildNodes();
        for (int i = 0; i < list.getLength(); i++) {
            if (list.item(i) instanceof Element e && e.getTagName().equalsIgnoreCase(name)) {
                return e;
            }
        }
        return null;
    }

    private static String text(Element e) {
        return e == null || e.getTextContent().isBlank() ? null : e.getTextContent().trim();
    }

    /** Upper bounds that keep a hostile or mistyped file from expanding into millions of steps or seconds. */
    static final int MAX_DURATION_SEC = 6 * 3600;
    static final int MAX_REPEAT = 100;
    static final int MAX_CADENCE = 250;
    static final int MAX_POWER_PCT = 300;

    private static Integer intAttr(Element e, String name) {
        if (!e.hasAttribute(name)) {
            return null;
        }
        int max = name.equals("Repeat") ? MAX_REPEAT : name.startsWith("Cadence") ? MAX_CADENCE : MAX_DURATION_SEC;
        return bounded(e, name, number(e, name), max);
    }

    /** Fraction of FTP → percent. */
    private static Integer pct(Element e, String name) {
        if (!e.hasAttribute(name)) {
            return null;
        }
        return bounded(e, name, number(e, name) * 100, MAX_POWER_PCT);
    }

    private static double number(Element e, String name) {
        try {
            return Double.parseDouble(e.getAttribute(name).trim());
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException(Lang.of("Nieprawidłowa liczba w " + e.getTagName() + "/" + name + ".",
                    "Invalid number in " + e.getTagName() + "/" + name + "."));
        }
    }

    private static int bounded(Element e, String name, double value, int max) {
        // also catches NaN/Infinity and values that would overflow the int cast
        if (!(value >= 0 && value <= max)) {
            throw new IllegalArgumentException(e.getTagName() + "/" + name + " is out of range (0–" + max + ").");
        }
        return (int) Math.round(value);
    }

    private static long lengthSec(WorkoutStep step) {
        if ("interval".equals(step.getType())) {
            long cycle = (long) safe(step.getOnDurationSec()) + safe(step.getOffDurationSec());
            return cycle * (step.getRepeat() == null ? 1 : step.getRepeat());
        }
        return safe(step.getDurationSec());
    }

    private static int safe(Integer value) {
        return value == null ? 0 : value;
    }

    private static Integer firstNonNull(Integer a, Integer b) {
        return a != null ? a : b;
    }
}
