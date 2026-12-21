package pl.strava.analizator.feedback.adapters.web;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackDto;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackRequest;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackListDto;
import pl.strava.analizator.feedback.application.ActivityFeedbackService;

/** Session RPE after activities: pending list for the required dialog, read and edit per activity. */
@RestController
@RequestMapping("/api/v2")
@RequiredArgsConstructor
public class V2ActivityFeedbackController {

    private final ActivityFeedbackService service;

    @GetMapping("/activity-feedback/pending")
    public PendingFeedbackListDto getPending() {
        return service.pending();
    }

    @GetMapping("/activities/{activityId}/feedback")
    public ResponseEntity<ActivityFeedbackDto> getFeedback(@PathVariable UUID activityId) {
        return service.get(activityId).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/activities/{activityId}/feedback")
    public ActivityFeedbackDto saveFeedback(@PathVariable UUID activityId, @RequestBody ActivityFeedbackRequest request) {
        return service.save(activityId, request);
    }
}
