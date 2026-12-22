package pl.strava.analizator.ai.adapters.web;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.application.AiProviderConfigService;
import pl.strava.analizator.ai.application.dto.AiConnectionCheckDto;
import pl.strava.analizator.ai.application.dto.AiProviderDto;
import pl.strava.analizator.ai.application.dto.AiProviderUpdateDto;

@RestController
@RequestMapping("/api/v2/ai/provider")
@RequiredArgsConstructor
public class AiProviderController {

    private final AiProviderConfigService service;

    @GetMapping
    public AiProviderDto getProvider() {
        return service.get();
    }

    @PutMapping
    public AiProviderDto saveProvider(@RequestBody AiProviderUpdateDto request) {
        return service.save(request);
    }

    @PutMapping("/texts")
    public AiProviderDto enableTexts(@RequestParam boolean enabled) {
        return service.enableTexts(enabled);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProvider() {
        service.delete();
    }

    @PostMapping("/check")
    public AiConnectionCheckDto checkProvider() {
        return service.check();
    }
}
