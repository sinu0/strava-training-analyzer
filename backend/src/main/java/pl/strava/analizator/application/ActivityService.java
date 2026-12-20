package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.ActivitySummaryDto;
import pl.strava.analizator.application.dto.ActivitySummaryPageDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.vo.ActivityFilter;
import pl.strava.analizator.domain.vo.ActivityPage;

@Service
@RequiredArgsConstructor
public class ActivityService {

    private final ActivityRepository activityRepository;
    private final ActivityTrainingEffectRepository trainingEffectRepository;

    public ActivitySummaryPageDto findAll(String sportType, OffsetDateTime from, OffsetDateTime to,
            BigDecimal minDistanceM, BigDecimal maxDistanceM,
            Integer minMovingTimeSec, Integer maxMovingTimeSec,
            Short minAvgPowerW, Short maxAvgPowerW,
            Short minAvgHr, Short maxAvgHr,
            int page, int size) {
        ActivityFilter filter = new ActivityFilter(
            sportType, from, to,
            minDistanceM, maxDistanceM,
            minMovingTimeSec, maxMovingTimeSec,
            minAvgPowerW, maxAvgPowerW,
            minAvgHr, maxAvgHr,
            page, size
        );
        ActivityPage activityPage = activityRepository.findFiltered(filter);
        Map<UUID, ActivityTrainingEffect> effects = trainingEffectRepository.findByActivityIds(
                activityPage.items().stream().map(Activity::getId).toList());
        List<ActivitySummaryDto> items = activityPage.items().stream()
                .map(activity -> toSummary(activity, effects.get(activity.getId())))
                .toList();
        return ActivitySummaryPageDto.builder()
                .items(items)
                .total(activityPage.total())
                .page(activityPage.page())
                .size(activityPage.size())
                .totalPages(activityPage.totalPages())
                .build();
    }

    private ActivitySummaryDto toSummary(Activity a, ActivityTrainingEffect effect) {
        return ActivitySummaryDto.builder()
                .id(a.getId())
                .externalId(a.getExternalId())
                .sportType(a.getSportType())
                .name(a.getName())
                .startedAt(a.getStartedAt())
                .movingTimeSec(a.getMovingTimeSec())
                .distanceM(a.getDistanceM())
                .elevationGainM(a.getElevationGainM())
                .avgHeartrate(a.getAvgHeartrate())
                .avgPowerW(a.getAvgPowerW())
                .avgSpeedMs(a.getAvgSpeedMs())
                .calories(a.getCalories())
                .summaryPolyline(a.getSummaryPolyline())
                .photoUrls(a.getPhotoUrls())
                .primaryBenefit(effect != null ? effect.getPrimaryBenefit() : null)
                .trainingScore(effect != null ? effect.getTrainingScore() : null)
                .build();
    }
}
