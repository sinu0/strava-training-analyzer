package pl.strava.analizator.equipment.application;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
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

    public List<EquipmentDto> getAll() {
        return equipmentRepository.findAll().stream()
                .sorted(Comparator.comparing(Equipment::getTotalKm).reversed())
                .map(this::toDto)
                .toList();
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

        return toDto(equipmentRepository.save(equipment));
    }

    @Transactional
    public void delete(UUID id) {
        equipmentRepository.deleteById(id);
    }

    private EquipmentDto toDto(Equipment e) {
        double usagePercent = e.getReplacementIntervalKm() != null && e.getReplacementIntervalKm() > 0
                ? Math.round(e.getTotalKm() / e.getReplacementIntervalKm() * 1000.0) / 10.0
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
                .totalKm(e.getTotalKm())
                .usagePercent(usagePercent)
                .status(e.getStatus() != null ? e.getStatus().name() : null)
                .notes(e.getNotes())
                .createdAt(e.getCreatedAt())
                .updatedAt(e.getUpdatedAt())
                .build();
    }
}
