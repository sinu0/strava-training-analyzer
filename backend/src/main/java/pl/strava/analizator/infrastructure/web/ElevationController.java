package pl.strava.analizator.infrastructure.web;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ElevationService;
import pl.strava.analizator.application.dto.ElevationRequest;
import pl.strava.analizator.application.dto.ElevationResponse;

@RestController
@RequestMapping("/api/v2/elevation")
@RequiredArgsConstructor
public class ElevationController {

    private final ElevationService elevationService;

    @PostMapping
    public ElevationResponse lookup(@RequestBody ElevationRequest request) {
        return new ElevationResponse(elevationService.lookup(request.getPoints()));
    }
}
