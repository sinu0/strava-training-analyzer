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
import pl.strava.analizator.domain.i18n.Lang;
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
            return CoachMemorySummaryDto.builder().preferences(List.of()).build();
        }

        List<CoachMemoryPreferenceDto> preferences = feedback.stream()
                .collect(Collectors.groupingBy(TrainingAdjustmentFeedback::getSuggestionType))
                .entrySet().stream()
                .map(entry -> toCoachMemoryPreference(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparingInt(this::feedbackCount).reversed()
                        .thenComparing(CoachMemoryPreferenceDto::getSuggestionType))
                .toList();

        return CoachMemorySummaryDto.builder()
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
            return Lang.of("Pamięć coacha: zwykle akceptujesz takie korekty — ", "Coach memory: you usually accept this kind of change — ") + preference.getGuidance();
        }
        if (preference.getAcceptanceRate() <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return Lang.of("Pamięć coacha: zwykle odrzucasz taki ruch — ", "Coach memory: you usually reject this kind of change — ") + preference.getGuidance();
        }
        return Lang.of("Pamięć coacha: przy tej korekcie decyzje są mieszane.", "Coach memory: your answers to this change are mixed.");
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

    private String buildCoachMemoryGuidance(String suggestionType, double acceptanceRate) {
        if (acceptanceRate >= COACH_MEMORY_CLEAR_PREFERENCE) {
            return switch (suggestionType) {
                case "LIGHTEN" -> Lang.of("najpierw tniesz koszt zamiast kasować bodziec.", "you cut the load first instead of dropping the session.");
                case "SHIFT" -> Lang.of("lepiej działa przesunięcie bodźca niż jazda na siłę.", "moving the session works better than forcing it.");
                case "RECOVER" -> Lang.of("regeneracja zwykle ratuje kolejny ważny dzień.", "recovery usually saves the next important day.");
                case "AUTO_SWAP" -> Lang.of("równoważny wariant dnia zwykle ci pasuje.", "an equivalent session usually suits you.");
                case "TAPER" -> Lang.of("ochrona świeżości przed ważnym terminem zwykle się broni.", "protecting freshness before an important date usually pays off.");
                default -> Lang.of("ten typ korekty zwykle dobrze trafia.", "this kind of change usually fits.");
            };
        }
        if (acceptanceRate <= (1 - COACH_MEMORY_CLEAR_PREFERENCE)) {
            return switch (suggestionType) {
                case "LIGHTEN" -> Lang.of("częściej bronisz pełnego bodźca albo wolisz przesunięcie.", "you tend to keep the full session or prefer to move it.");
                case "SHIFT" -> Lang.of("rzadko przesuwasz akcent, więc potrzebna jest mocniejsza alternatywa na dziś.", "you rarely move a hard session, so today needs a stronger alternative.");
                case "RECOVER" -> Lang.of("pełne odpuszczenie rzadko jest twoim pierwszym wyborem.", "a full day off is rarely your first choice.");
                case "AUTO_SWAP" -> Lang.of("automat warto traktować jako awaryjne obejście, nie domyślny ruch.", "treat the automatic swap as a fallback, not the default.");
                case "TAPER" -> Lang.of("zwykle chcesz jeszcze podtrzymać rytm zamiast mocno odcinać koszt.", "you usually want to keep the rhythm rather than cut the load hard.");
                default -> Lang.of("ten typ korekty wymaga lepszego uzasadnienia.", "this kind of change needs a better reason.");
            };
        }
        return Lang.of("przy tym ruchu decyzje są jeszcze mieszane.", "your answers to this change are still mixed.");
    }

    private int feedbackCount(CoachMemoryPreferenceDto preference) {
        return preference.getAcceptedCount() + preference.getRejectedCount();
    }
}
