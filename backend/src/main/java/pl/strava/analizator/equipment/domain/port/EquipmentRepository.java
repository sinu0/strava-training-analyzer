package pl.strava.analizator.equipment.domain.port;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.equipment.domain.Equipment;

public interface EquipmentRepository {

    List<Equipment> findAll();

    Optional<Equipment> findById(UUID id);

    Equipment save(Equipment equipment);

    void deleteById(UUID id);

}
