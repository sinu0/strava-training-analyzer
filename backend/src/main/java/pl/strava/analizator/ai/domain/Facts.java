package pl.strava.analizator.ai.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.function.Consumer;

/** "Label: value" lines in Polish: all the model gets to see. A missing value leaves no line. */
public class Facts {

    private final StringBuilder text = new StringBuilder();
    private final String indent;

    public Facts() {
        this("");
    }

    private Facts(String indent) {
        this.indent = indent;
    }

    public Facts add(String label, Object value) {
        if (value != null) {
            text.append(indent).append(label).append(": ").append(value).append('\n');
        }
        return this;
    }

    public Facts add(String label, Number value, int decimals) {
        return add(label, rounded(value, decimals));
    }

    /** Leaves out the heading too when the section has no lines. */
    public Facts section(String label, Consumer<Facts> content) {
        Facts section = new Facts(indent + "  ");
        content.accept(section);
        if (!section.text.isEmpty()) {
            text.append(indent).append(label).append(":\n").append(section.text);
        }
        return this;
    }

    @Override
    public String toString() {
        return text.toString();
    }

    private static String rounded(Number value, int decimals) {
        if (value == null || !Double.isFinite(value.doubleValue())) {
            return null;
        }
        BigDecimal rounded = BigDecimal.valueOf(value.doubleValue()).setScale(decimals, RoundingMode.HALF_UP);
        return rounded.signum() == 0 ? "0" : rounded.stripTrailingZeros().toPlainString();
    }
}
