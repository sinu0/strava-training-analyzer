package pl.strava.analizator.infrastructure.strava;

import java.util.List;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.SyncDataSource;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.infrastructure.strava.dto.StravaActivityDto;
import pl.strava.analizator.infrastructure.strava.dto.StravaActivityPhotoDto;
import pl.strava.analizator.infrastructure.strava.dto.StravaStreamDto;

@Component
@RequiredArgsConstructor
public class StravaSyncAdapter implements SyncDataSource {

    private final StravaApiClient stravaApiClient;
    private final StravaActivityMapper activityMapper;

    private AthleteProfile currentProfile;

    public void setProfile(AthleteProfile profile) {
        this.currentProfile = profile;
    }


    private Activity fetchActivityDetail(String externalId) {
        requireProfile();
        StravaActivityDto detail = stravaApiClient.getActivityDetail(currentProfile, externalId);
        List<StravaStreamDto> streams = stravaApiClient.getActivityStreams(currentProfile, externalId);
        List<String> photoUrls = stravaApiClient.getActivityPhotos(currentProfile, externalId).stream()
                .map(StravaActivityPhotoDto::bestUrl)
                .filter(url -> url != null && !url.isBlank())
                .toList();
        return activityMapper.toDomain(detail, streams, photoUrls);
    }

    @Override
    public List<Activity> fetchActivitiesPage(AthleteProfile profile, int page, Long afterEpoch) {
        setProfile(profile);
        List<StravaActivityDto> dtos = stravaApiClient.getActivities(profile, page, afterEpoch);
        return dtos.stream()
                .map(dto -> activityMapper.toDomain(dto, List.of(), List.of()))
                .toList();
    }

    @Override
    public Activity fetchActivityWithStreams(AthleteProfile profile, String externalId) {
        setProfile(profile);
        return fetchActivityDetail(externalId);
    }

    @Override
    public Activity fetchActivityMetadata(AthleteProfile profile, String externalId) {
        setProfile(profile);
        StravaActivityDto detail = stravaApiClient.getActivityDetail(profile, externalId);
        return activityMapper.toDomain(detail, List.of(), List.of());
    }

    @Override
    public Activity fetchActivityForSegmentBackfill(AthleteProfile profile, String externalId) {
        setProfile(profile);
        StravaActivityDto detail = stravaApiClient.getActivityDetail(profile, externalId);
        List<StravaStreamDto> streams = stravaApiClient.getActivityStreams(profile, externalId);
        return activityMapper.toDomain(detail, streams, List.of());
    }

    @Override
    public List<String> fetchActivityPhotoUrls(AthleteProfile profile, String externalId) {
        setProfile(profile);
        return stravaApiClient.getActivityPhotos(profile, externalId).stream()
                .map(StravaActivityPhotoDto::bestUrl)
                .filter(url -> url != null && !url.isBlank())
                .toList();
    }

    @Override
    public int countNewActivities(AthleteProfile profile, long afterEpoch) {
        setProfile(profile);
        List<StravaActivityDto> dtos = stravaApiClient.getActivities(profile, 1, afterEpoch, 100);
        return dtos.size();
    }

    private void requireProfile() {
    }
}
