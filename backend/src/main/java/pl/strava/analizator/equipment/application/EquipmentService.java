package pl.strava.analizator.equipment.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.equipment.domain.Equipment;
import pl.strava.analizator.equipment.domain.EquipmentStatus;
import pl.strava.analizator.equipment.domain.EquipmentType;
import pl.strava.analizator.equipment.domain.port.EquipmentRepository;
import pl.strava.analizator.equipment.application.dto.EquipmentDto;
import pl.strava.analizator.equipment.application.dto.SaveEquipmentRequest;

@Service
@RequiredArgsConstructor
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final ActivityReadRepository activityReadRepository;

    public List<EquipmentDto> getAll() {
        List<Equipment> items = equipmentRepository.findAll();
        if (items.isEmpty()) return List.of();
        // one query from the oldest part; each part then counts only rides after its own added date
        OffsetDateTime oldest = items.stream().map(Equipment::getCreatedAt).filter(java.util.Objects::nonNull)
                .min(Comparator.naturalOrder()).map(i -> i.atOffset(ZoneOffset.UTC)).orElse(null);
        List<ActivityCoreView> rides = oldest == null ? List.of()
                : activityReadRepository.findCoresBetween(oldest, OffsetDateTime.now(ZoneOffset.UTC)).stream()
                        .filter(ActivityCoreView::isCycling).toList();
        return items.stream()
                .map(e -> toDto(e, currentKm(e, rides)))
                .sorted(Comparator.comparing(EquipmentDto::getTotalKm).reversed())
                .toList();
    }

    /**
     * Km = km typed at creation + distance of cycling rides since the part was added (one bike assumed).
     * Tyres and brake pads wear only outdoors; every other part also counts trainer/virtual rides.
     */
    static double currentKm(Equipment e, List<ActivityCoreView> rides) {
        boolean outdoorOnly = e.getType() == EquipmentType.TIRE || e.getType() == EquipmentType.BRAKE_PAD;
        double meters = rides.stream()
                .filter(a -> e.getCreatedAt() == null || a.getStartedAt().toInstant().isAfter(e.getCreatedAt()))
                .filter(a -> !outdoorOnly || !a.isIndoor())
                .map(ActivityCoreView::getDistanceM).filter(java.util.Objects::nonNull)
                .mapToDouble(BigDecimal::doubleValue).sum();
        return e.getTotalKm() + meters / 1000.0;
    }

    @Transactional
    public EquipmentDto save(SaveEquipmentRequest request) {
        EquipmentType type = EquipmentType.valueOf(request.getType().toUpperCase());
        Instant now = Instant.now();

        Equipment equipment = Equipment.builder()
                .name(request.getName())
                .type(type)
                .brand(request.getBrand())
                .model(request.getModel())
                .purchaseDate(request.getPurchaseDate())
                .purchasePrice(request.getPurchasePrice())
                .replacementIntervalKm(request.getReplacementIntervalKm())
                .totalKm(request.getTotalKm() != null ? request.getTotalKm() : 0)
                .status(EquipmentStatus.ACTIVE)
                .notes(request.getNotes())
                .createdAt(now)
                .updatedAt(now)
                .build();

        Equipment saved = equipmentRepository.save(equipment);
        return toDto(saved, saved.getTotalKm());
    }

    @Transactional
    public void delete(UUID id) {
        equipmentRepository.deleteById(id);
    }

    private EquipmentDto toDto(Equipment e, double km) {
        double usagePercent = e.getReplacementIntervalKm() != null && e.getReplacementIntervalKm() > 0
                ? Math.round(km / e.getReplacementIntervalKm() * 1000.0) / 10.0
                : 0;

        return EquipmentDto.builder()
                .id(e.getId())
                .name(e.getName())
                .type(e.getType() != null ? e.getType().name() : null)
                .brand(e.getBrand())
                .model(e.getModel())
                .purchaseDate(e.getPurchaseDate())
                .purchasePrice(e.getPurchasePrice())
                .replacementIntervalKm(e.getReplacementIntervalKm())
                .totalKm(km)
                .usagePercent(usagePercent)
                .status(e.getStatus() != null ? e.getStatus().name() : null)
                .notes(e.getNotes())
                .createdAt(e.getCreatedAt())
                .updatedAt(e.getUpdatedAt())
                .build();
    }
}
