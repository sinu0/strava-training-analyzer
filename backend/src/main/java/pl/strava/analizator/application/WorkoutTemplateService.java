package pl.strava.analizator.application;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.WorkoutTemplateDto;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@Service
@RequiredArgsConstructor
public class WorkoutTemplateService {

    private final WorkoutTemplateRepository repository;

    public List<WorkoutTemplateDto> getAll() {
        return repository.findAll().stream()
                .map(WorkoutTemplateDto::fromDomain)
                .toList();
    }

    public List<WorkoutTemplateDto> getByCategory(String category) {
        WorkoutCategory cat = WorkoutCategory.valueOf(category);
        return repository.findByCategory(cat).stream()
                .map(WorkoutTemplateDto::fromDomain)
                .toList();
    }

    public void delete(UUID id) {
        repository.deleteById(id);
    }
}
