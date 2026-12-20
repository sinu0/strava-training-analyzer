package pl.strava.analizator.infrastructure.web;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.WorkoutTemplateService;
import pl.strava.analizator.application.dto.WorkoutTemplateDto;

@RestController
@RequestMapping("/api/training/templates")
@RequiredArgsConstructor
public class WorkoutTemplateController {

    private final WorkoutTemplateService templateService;

    @GetMapping
    public ResponseEntity<List<WorkoutTemplateDto>> getAll(
            @RequestParam(required = false) String category) {
        List<WorkoutTemplateDto> result = category != null
                ? templateService.getByCategory(category)
                : templateService.getAll();
        return ResponseEntity.ok(result);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        templateService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Void> handleNotFound(IllegalArgumentException ex) {
        return ResponseEntity.notFound().build();
    }
}
