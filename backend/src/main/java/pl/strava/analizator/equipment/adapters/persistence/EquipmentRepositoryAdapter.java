package pl.strava.analizator.equipment.adapters.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.equipment.domain.Equipment;
import pl.strava.analizator.equipment.domain.port.EquipmentRepository;
import pl.strava.analizator.equipment.adapters.persistence.EquipmentJpaRepository;
import pl.strava.analizator.equipment.adapters.persistence.EquipmentMapper;

@Component
@RequiredArgsConstructor
public class EquipmentRepositoryAdapter implements EquipmentRepository {

    private final EquipmentJpaRepository jpa;
    private final EquipmentMapper mapper;

    @Override
    public List<Equipment> findAll() {
        return jpa.findAll().stream().map(mapper::toDomain).toList();
    }

    @Override
    public Optional<Equipment> findById(UUID id) {
        return jpa.findById(id).map(mapper::toDomain);
    }

    @Override
    public Equipment save(Equipment equipment) {
        return mapper.toDomain(jpa.save(mapper.toEntity(equipment)));
    }

    @Override
    public void deleteById(UUID id) {
        jpa.deleteById(id);
    }

}
