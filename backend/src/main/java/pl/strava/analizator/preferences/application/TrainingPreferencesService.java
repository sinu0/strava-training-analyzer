package pl.strava.analizator.preferences.application;

import java.time.DayOfWeek;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.preferences.domain.TrainingPreferences;
import pl.strava.analizator.preferences.domain.port.TrainingPreferencesRepository;

@Service @RequiredArgsConstructor
public class TrainingPreferencesService {
    private final TrainingPreferencesRepository repository;

    public TrainingPreferences get() { return repository.find().orElseGet(() -> TrainingPreferences.builder().build()); }

    @Transactional public TrainingPreferences save(TrainingPreferences request) {
        if (request.getRevision() != get().getRevision()) throw new UiPreferencesConflictException(Lang.of("Kontekst zmienił się. Odśwież dane przed zapisem.", "The training context has changed. Refresh before saving."));
        if (request.getTargetValue() != null && (!Double.isFinite(request.getTargetValue()) || request.getTargetValue() <= 0))
            throw new IllegalArgumentException(Lang.of("Wartość celu musi być dodatnia", "The goal value must be positive"));
        if (request.getAvailableMinutes() == null || request.getConstraints() == null || request.getConstraints().size() > 100)
            throw new IllegalArgumentException(Lang.of("Wymagana dostępność i maksymalnie 100 ograniczeń", "Availability is required, and at most 100 limits"));
        request.getAvailableMinutes().forEach((day, minutes) -> {
            if (day == null) throw new IllegalArgumentException(Lang.of("Wymagany dzień tygodnia", "A day of the week is required"));
            DayOfWeek.valueOf(day);
            if (minutes == null || minutes < 0 || minutes > 720) throw new IllegalArgumentException(Lang.of("Dostępność: 0–720 minut", "Availability: 0–720 minutes"));
        });
        request.getConstraints().forEach(c -> {
            if (c == null || c.getType() == null || c.getFrom() == null || c.getTo() == null || c.getFrom().isAfter(c.getTo())
                    || !Set.of("BLOCKED", "RETURN_TO_TRAINING").contains(c.getType())) throw new IllegalArgumentException(Lang.of("Nieprawidłowy zakres lub typ ograniczenia", "Invalid range or type of the limit"));
            if (c.getNote() != null && c.getNote().length() > 500) throw new IllegalArgumentException(Lang.of("Notatka: maksymalnie 500 znaków", "Note: at most 500 characters"));
        });
        if (request.getEnvironment() == null || !Set.of("MIXED", "INDOOR", "OUTDOOR").contains(request.getEnvironment())) throw new IllegalArgumentException(Lang.of("Nieprawidłowe środowisko treningu", "Invalid training place"));
        request.setRevision(request.getRevision() + 1);
        return repository.save(request);
    }
}
