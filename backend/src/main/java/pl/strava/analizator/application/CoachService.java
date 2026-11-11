package pl.strava.analizator.application;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.AdaptiveCoachRequest;
import pl.strava.analizator.application.dto.AdaptiveCoachResponse;

/**
 * Coach facade over {@link AdaptiveCoachService}: today's decision for the Today screen.
 */
@Service
@RequiredArgsConstructor
public class CoachService {

    private final AdaptiveCoachService adaptiveCoachService;

    public AdaptiveCoachResponse getTodayDecision() {
        return adaptiveCoachService.decideWithRealData(AdaptiveCoachRequest.builder().build());
    }
}
