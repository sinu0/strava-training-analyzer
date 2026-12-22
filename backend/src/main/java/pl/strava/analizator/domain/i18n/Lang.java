package pl.strava.analizator.domain.i18n;

import java.util.Locale;

/**
 * Language of the current request. Texts shown to the user are written in both languages where they are made:
 * {@code Lang.of("Próg", "Threshold")}. Outside a request (jobs, imports) and by default it is Polish, so never
 * store such a text or compare it in code: keep a code and make the text when it is read.
 */
public final class Lang {
    private static final Locale POLISH = Locale.forLanguageTag("pl-PL");
    private static final ThreadLocal<Locale> CURRENT = ThreadLocal.withInitial(() -> POLISH);

    private Lang() {
    }

    public static String of(String polish, String english) {
        return locale() == POLISH ? polish : english;
    }

    /** For number and date formats inside a text. */
    public static Locale locale() {
        return CURRENT.get();
    }

    /** English for "en…", Polish for anything else. */
    public static void use(String languageTag) {
        CURRENT.set(languageTag != null && languageTag.toLowerCase(Locale.ROOT).startsWith("en") ? Locale.UK : POLISH);
    }

    public static void clear() {
        CURRENT.remove();
    }
}
