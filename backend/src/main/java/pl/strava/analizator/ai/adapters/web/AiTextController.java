package pl.strava.analizator.ai.adapters.web;

import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.application.AiTextService;
import pl.strava.analizator.ai.application.dto.AiTextDto;
import pl.strava.analizator.ai.domain.AiTextUnavailableException;

/** GET returns what is saved; POST may ask the provider, which costs money. */
@RestController
@RequestMapping("/api/v2/ai/texts")
@RequiredArgsConstructor
public class AiTextController {

    private final AiTextService service;

    @GetMapping("/today")
    public AiTextDto getToday() {
        return service.today();
    }

    @PostMapping("/today")
    public AiTextDto writeToday() {
        return service.writeToday();
    }

    @GetMapping("/rides/{id}")
    public AiTextDto getRide(@PathVariable UUID id) {
        return service.ride(id);
    }

    @PostMapping("/rides/{id}")
    public AiTextDto writeRide(@PathVariable UUID id) {
        return service.writeRide(id);
    }

    @ExceptionHandler(AiTextUnavailableException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    public Map<String, String> handleUnavailable(AiTextUnavailableException exception) {
        return Map.of("message", exception.getMessage());
    }
}
