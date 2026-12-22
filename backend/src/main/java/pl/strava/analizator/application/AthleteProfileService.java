package pl.strava.analizator.application;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.AthleteProfileDto;
import pl.strava.analizator.application.dto.TrainingZoneDto;
import pl.strava.analizator.application.dto.UpdateProfileRequest;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.TrainingZone;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.TrainingZoneRepository;

@Service
@RequiredArgsConstructor
public class AthleteProfileService {

    private final java.time.Clock clock;

    private final AthleteProfileRepository profileRepository;
    private final TrainingZoneRepository trainingZoneRepository;
    private final FtpHistoryService ftpHistory;

    public AthleteProfileDto getProfile() {
        AthleteProfile profile = profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found"));
        return toDto(profile);
    }

    public AthleteProfileDto updateProfile(UpdateProfileRequest request) {
        AthleteProfile existing = profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found"));

        AthleteProfile updated = AthleteProfile.builder()
                .id(existing.getId())
                .name(request.getName() != null ? request.getName() : existing.getName())
                .email(existing.getEmail())
                .ftpWatts(request.getFtpWatts() != null ? request.getFtpWatts() : existing.getFtpWatts())
                .lthrBpm(request.getLthrBpm() != null ? request.getLthrBpm() : existing.getLthrBpm())
                .maxHrBpm(request.getMaxHrBpm() != null ? request.getMaxHrBpm() : existing.getMaxHrBpm())
                .restingHrBpm(request.getRestingHrBpm() != null ? request.getRestingHrBpm() : existing.getRestingHrBpm())
                .weightKg(request.getWeightKg() != null ? request.getWeightKg() : existing.getWeightKg())
                .dateOfBirth(request.getDateOfBirth() != null ? request.getDateOfBirth() : existing.getDateOfBirth())
                .heightCm(request.getHeightCm() != null ? request.getHeightCm() : existing.getHeightCm())
                .sex(request.getSex() != null ? request.getSex() : existing.getSex())
                .stravaAthleteId(existing.getStravaAthleteId())
                .stravaAccessToken(existing.getStravaAccessToken())
                .stravaRefreshToken(existing.getStravaRefreshToken())
                .stravaTokenExpires(existing.getStravaTokenExpires())
                .createdAt(existing.getCreatedAt())
                .updatedAt(Instant.now())
                .build();
        // checked on the merged profile: a partial update can break the order with a value stored earlier
        if (updated.getLthrBpm() != null && updated.getMaxHrBpm() != null && updated.getLthrBpm() >= updated.getMaxHrBpm()) {
            throw new IllegalArgumentException(Lang.of("Tętno progowe musi być niższe od maksymalnego.", "Threshold heart rate must be below max heart rate."));
        }
        if (updated.getRestingHrBpm() != null && updated.getLthrBpm() != null
                && updated.getRestingHrBpm() >= updated.getLthrBpm()) {
            throw new IllegalArgumentException(Lang.of("Tętno spoczynkowe musi być niższe od progowego.", "Resting heart rate must be below threshold heart rate."));
        }

        AthleteProfileDto saved = toDto(profileRepository.save(updated));
        if (request.getFtpWatts() != null && !request.getFtpWatts().equals(existing.getFtpWatts())) {
            ftpHistory.recordChange(existing.getFtpWatts(), request.getFtpWatts());
        }
        return saved;
    }

    private AthleteProfileDto toDto(AthleteProfile profile) {
        List<TrainingZoneDto> currentZones = trainingZoneRepository.findCurrentZones(LocalDate.now(clock)).stream()
            .map(this::toZoneDto)
            .toList();

        return AthleteProfileDto.builder()
                .id(profile.getId())
                .name(profile.getName())
                .email(profile.getEmail())
                .ftpWatts(profile.getFtpWatts())
                .lthrBpm(profile.getLthrBpm())
                .maxHrBpm(profile.getMaxHrBpm())
                .restingHrBpm(profile.getRestingHrBpm())
                .weightKg(profile.getWeightKg())
                .dateOfBirth(profile.getDateOfBirth())
                .heightCm(profile.getHeightCm())
                .sex(profile.getSex())
                .stravaConnected(profile.hasStrava())
                .stravaAthleteId(profile.getStravaAthleteId())
                .currentZones(currentZones)
                .createdAt(profile.getCreatedAt())
                .updatedAt(profile.getUpdatedAt())
                .build();
    }

    private TrainingZoneDto toZoneDto(TrainingZone zone) {
        return TrainingZoneDto.builder()
                .id(zone.getId())
                .zoneType(zone.getZoneType())
                .zoneNumber(zone.getZoneNumber())
                .zoneName(zone.getZoneName())
                .minValue(zone.getMinValue())
                .maxValue(zone.getMaxValue())
                .color(zone.getColor())
                .validFrom(zone.getValidFrom())
                .validTo(zone.getValidTo())
                .build();
    }
}
