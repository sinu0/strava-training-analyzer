package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.RecordAdjustmentFeedbackRequest;
import pl.strava.analizator.domain.model.AdjustmentFeedbackDecision;
import pl.strava.analizator.domain.model.TrainingAdjustmentFeedback;
import pl.strava.analizator.domain.port.TrainingAdjustmentFeedbackRepository;

@ExtendWith(MockitoExtension.class)
class CoachMemoryServiceTest {

    @Mock private TrainingAdjustmentFeedbackRepository trainingAdjustmentFeedbackRepository;

    @InjectMocks private CoachMemoryService service;

    @Test
    void recordAdjustmentFeedback_aSecondAnswerReplacesTheFirst() {
        UUID planId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2025, 1, 7);
        TrainingAdjustmentFeedback first = feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED).toBuilder().date(date).planId(planId).build();
        when(trainingAdjustmentFeedbackRepository.findByDateBetween(date, date)).thenReturn(List.of(first));

        service.recordAdjustmentFeedback(RecordAdjustmentFeedbackRequest.builder().date(date).planId(planId)
                .suggestionType("LIGHTEN").feedback("REJECTED").build());

        ArgumentCaptor<TrainingAdjustmentFeedback> captor = ArgumentCaptor.forClass(TrainingAdjustmentFeedback.class);
        verify(trainingAdjustmentFeedbackRepository).save(captor.capture());
        assertThat(captor.getValue().getId()).isEqualTo(first.getId());
        assertThat(captor.getValue().getDecision()).isEqualTo(AdjustmentFeedbackDecision.REJECTED);
    }

    @Test
    void recordAdjustmentFeedback_savesFeedbackEntry() {
        UUID planId = UUID.randomUUID();
        RecordAdjustmentFeedbackRequest request = RecordAdjustmentFeedbackRequest.builder()
                .date(LocalDate.of(2025, 1, 7))
                .planId(planId)
                .suggestionType("LIGHTEN")
                .suggestionTitle("Zdejmij intensywność")
                .feedback("ACCEPTED")
                .build();

        service.recordAdjustmentFeedback(request);

        ArgumentCaptor<TrainingAdjustmentFeedback> captor = ArgumentCaptor.forClass(TrainingAdjustmentFeedback.class);
        verify(trainingAdjustmentFeedbackRepository).save(captor.capture());
        assertThat(captor.getValue().getPlanId()).isEqualTo(planId);
        assertThat(captor.getValue().getSuggestionType()).isEqualTo("LIGHTEN");
        assertThat(captor.getValue().getDecision()).isEqualTo(AdjustmentFeedbackDecision.ACCEPTED);
    }

    @Test
    void getCoachMemory_summarizesAcceptedAndRejectedPreferences() {
        when(trainingAdjustmentFeedbackRepository.findByCreatedAtAfter(any())).thenReturn(List.of(
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.REJECTED),
                feedback("SHIFT", AdjustmentFeedbackDecision.REJECTED),
                feedback("SHIFT", AdjustmentFeedbackDecision.REJECTED)
        ));

        CoachMemorySummaryDto summary = service.getCoachMemory();

        assertThat(summary.getPreferences()).hasSize(2);
        assertThat(summary.getPreferences().getFirst().getSuggestionType()).isEqualTo("LIGHTEN");
        assertThat(summary.getPreferences().getFirst().getAcceptedCount()).isEqualTo(2);
        assertThat(summary.getPreferences().getFirst().getRejectedCount()).isEqualTo(1);
        assertThat(summary.getCoachNote()).contains("LIGHTEN");
        assertThat(summary.getCoachNote()).contains("SHIFT");
    }

    private TrainingAdjustmentFeedback feedback(String suggestionType, AdjustmentFeedbackDecision decision) {
        return TrainingAdjustmentFeedback.builder()
                .id(UUID.randomUUID())
                .date(LocalDate.now().minusDays(2))
                .suggestionType(suggestionType)
                .suggestionTitle(suggestionType)
                .decision(decision)
                .createdAt(OffsetDateTime.now().minusDays(2))
                .build();
    }
}
