package pl.strava.analizator.application.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import lombok.Builder;
import lombok.Getter;
import pl.strava.analizator.domain.model.Activity;

@Getter
@Builder
public class RideCandidateDto {
    private UUID id;
    private String name;
    private OffsetDateTime startedAt;
    private Integer elapsedTimeSec;
    private String sportType;

    public static RideCandidateDto fromDomain(Activity activity) {
        return RideCandidateDto.builder().id(activity.getId()).name(activity.getName())
                .startedAt(activity.getStartedAt()).elapsedTimeSec(activity.getElapsedTimeSec())
                .sportType(activity.getSportType()).build();
    }
}
