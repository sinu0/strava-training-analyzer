package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.CoachMemoryPreferenceDto;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.RecordAdjustmentFeedbackRequest;
import pl.strava.analizator.domain.model.AdjustmentFeedbackDecision;
import pl.strava.analizator.domain.model.TrainingAdjustmentFeedback;
import pl.strava.analizator.domain.port.TrainingAdjustmentFeedbackRepository;

/** The rider's answers to the planner's suggestions and what they say about the next one. */
@Service
@RequiredArgsConstructor
public class CoachMemoryService {

    private static final int COACH_MEMORY_LOOKBACK_DAYS = 120;
    private static final int COACH_MEMORY_MIN_SIGNALS = 2;
    private static final double COACH_MEMORY_CLEAR_PREFERENCE = 0.65;

    private final TrainingAdjustmentFeedbackRepository trainingAdjustmentFeedbackRepository;

    @Transactional
    public void recordAdjustmentFeedback(RecordAdjustmentFeedbackRequest request) {
        if (request == null || request.getDate() == null || request.getSuggestionType() == null || request.getFeedback() == null) {
            throw new IllegalArgumentException("Adjustment feedback requires date, suggestionType, and feedback.");
        }

        // one answer per suggestion: a second click changes it instead of counting twice in the coach memory
        UUID existing = trainingAdjustmentFeedbackRepository.findByDateBetween(request.getDate(), request.getDate()).stream()
                .filter(f -> f.getSuggestionType().equals(request.getSuggestionType())
                        && Objects.equals(f.getPlanId(), request.getPlanId()))
                .map(TrainingAdjustmentFeedback::getId).findFirst().orElse(null);
        trainingAdjustmentFeedbackRepository.save(TrainingAdjustmentFeedback.builder()
                .id(existing)
                .date(request.getDate())
                .planId(request.getPlanId())
                .suggestionType(request.getSuggestionType())
                .suggestionTitle(request.getSuggestionTitle())
                .decision(AdjustmentFeedbackDecision.valueOf(request.getFeedback()))
                .createdAt(OffsetDateTime.now(ZoneOffset.UTC))
                .build());
    }

    public CoachMemorySummaryDto getCoachMemory() {
        List<TrainingAdjustmentFeedback> feedback = Optional.ofNullable(trainingAdjustmentFeedbackRepository.findByCreatedAtAfter(
                        OffsetDateTime.now(ZoneOffset.UTC).minusDays(COACH_MEMORY_LOOKBACK_DAYS)))
                .orElse(List.of());
        if (feedback.isEmpty()) {
            return CoachMemorySummaryDto.builder()
                    .headline("Planner dopiero uczy się twoich korekt.")
                    .coachNote("Brak zapisanej historii decyzji dla sugestii planera.")
                    .preferences(List.of())
                    .build();
        }

        List<CoachMemoryPreferenceDto> preferences = feedback.stream()
                .collect(Collectors.groupingBy(TrainingAdjustmentFeedback::getSuggestionType))
                .entrySet().stream()
                .map(entry -> toCoachMemoryPreference(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparingInt(this::feedbackCount).reversed()
                        .thenComparing(CoachMemoryPreferenceDto::getSuggestionType))
                .toList();

        return CoachMemorySummaryDto.builder()
                .headline(buildCoachMemoryHeadline(preferences))
                .coachNote(buildCoachMemoryNote(preferences))
                .preferences(preferences)
                .build();
    }

    /** Suggestion types the rider already answered, by day. */
    Map<LocalDate, Set<String>> answeredSuggestions(LocalDate from, LocalDate to) {
        return trainingAdjustmentFeedbackRepository.findByDateBetween(from, to).stream()
                .collect(Collectors.groupingBy(TrainingAdjustmentFeedback::getDate,
                        Collectors.mapping(TrainingAdjustmentFeedback::getSuggestionType, Collectors.toSet())));
    }

    /** What the rider usually does with this suggestion; null until there are enough answers. */
    String hintFor(String suggestionType, CoachMemorySummaryDto coachMemory) {
        if (coachMemory == null || coachMemory.getPreferences() == null) {
            return null;
        }
        CoachMemoryPreferenceDto preference = coachMemory.getPreferences().stream()
                .filter(candidate -> suggestionType.equals(candidate.getSuggestionType()))
                .findFirst()
                .orElse(null);
        if (preference == null || feedbackCount(preference) < COACH_MEMORY_MIN_SIGNALS) {
            return null;
        }
        if (preference.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return "Pamięć coacha: zwykle akceptujesz takie korekty — " + preference.getGuidance();
        }
        if (preference.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return "Pamięć coacha: zwykle odrzucasz taki ruch — " + preference.getGuidance();
        }
        return "Pamięć coacha: przy tej korekcie decyzje są mieszane.";
    }

    private CoachMemoryPreferenceDto toCoachMemoryPreference(String suggestionType, List<TrainingAdjustmentFeedback> feedback) {
        int accepted = (int) feedback.stream()
                .filter(entry -> entry.getDecision() == AdjustmentFeedbackDecision.ACCEPTED)
                .count();
        int rejected = feedback.size() - accepted;
        double acceptanceRate = feedback.isEmpty() ? 0.0 : (double) accepted / feedback.size();
        return CoachMemoryPreferenceDto.builder()
                .suggestionType(suggestionType)
                .acceptedCount(accepted)
                .rejectedCount(rejected)
                .acceptanceRate(BigDecimal.valueOf(acceptanceRate * 100.0).setScale(2, RoundingMode.HALF_UP).doubleValue() / 100.0)
                .guidance(buildCoachMemoryGuidance(suggestionType, acceptanceRate))
                .build();
    }

    private String buildCoachMemoryHeadline(List<CoachMemoryPreferenceDto> preferences) {
        CoachMemoryPreferenceDto strongest = preferences.stream().findFirst().orElse(null);
        if (strongest == null || feedbackCount(strongest) < COACH_MEMORY_MIN_SIGNALS) {
            return "Planner dopiero łapie twoje wzorce decyzji.";
        }
        if (strongest.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return strongest.getSuggestionType() + " zwykle przechodzi bez tarcia.";
        }
        if (strongest.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return strongest.getSuggestionType() + " zwykle odbija się od twojej decyzji.";
        }
        return "Pamięć korekt jest jeszcze mieszana.";
    }

    private String buildCoachMemoryNote(List<CoachMemoryPreferenceDto> preferences) {
        List<String> highlights = preferences.stream()
                .filter(preference -> feedbackCount(preference) >= COACH_MEMORY_MIN_SIGNALS)
                .map(preference -> {
                    if (preference.getAcceptanceRate() >= COACH_MEMORY_CLEAR_PREFERENCE) {
                        return preference.getSuggestionType() + " zwykle akceptowany";
                    }
                    if (preference.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
                        return preference.getSuggestionType() + " częściej odrzucany";
                    }
                    return preference.getSuggestionType() + " nadal bez jasnego wzorca";
                })
                .limit(3)
                .toList();
        if (highlights.isEmpty()) {
            return "Brakuje jeszcze powtarzalnych decyzji, żeby mocniej personalizować korekty.";
        }
        return String.join(". ", highlights) + ".";
    }

    private String buildCoachMemoryGuidance(String suggestionType, double acceptanceRate) {
        if (acceptanceRate >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return switch (suggestionType) {
                case "LIGHTEN" -> "najpierw tniesz koszt zamiast kasować bodziec.";
                case "SHIFT" -> "lepiej działa przesunięcie bodźca niż jazda na siłę.";
                case "RECOVER" -> "regeneracja zwykle ratuje kolejny ważny dzień.";
                case "AUTO_SWAP" -> "równoważny wariant dnia zwykle ci pasuje.";
                case "TAPER" -> "ochrona świeżości przed ważnym terminem zwykle się broni.";
                default -> "ten typ korekty zwykle dobrze trafia.";
            };
        }
        if (acceptanceRate <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return switch (suggestionType) {
                case "LIGHTEN" -> "częściej bronisz pełnego bodźca albo wolisz przesunięcie.";
                case "SHIFT" -> "rzadko przesuwasz akcent, więc potrzebna jest mocniejsza alternatywa na dziś.";
                case "RECOVER" -> "pełne odpuszczenie rzadko jest twoim pierwszym wyborem.";
                case "AUTO_SWAP" -> "automat warto traktować jako awaryjne obejście, nie domyślny ruch.";
                case "TAPER" -> "zwykle chcesz jeszcze podtrzymać rytm zamiast mocno odcinać koszt.";
                default -> "ten typ korekty wymaga lepszego uzasadnienia.";
            };
        }
        return "przy tym ruchu decyzje są jeszcze mieszane.";
    }

    private int feedbackCount(CoachMemoryPreferenceDto preference) {
        return preference.getAcceptedCount() + preference.getRejectedCount();
    }
}
