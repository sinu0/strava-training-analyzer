package pl.strava.analizator.infrastructure.web;


import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ActivityDataQualityService;
import pl.strava.analizator.application.dto.DataQualitySummaryDto;

@RestController
@RequestMapping("/api/v2/data-quality")
@RequiredArgsConstructor
public class V2DataQualityController {
    private final ActivityDataQualityService dataQualityService;

    @GetMapping("/summary")
    public DataQualitySummaryDto summary() { return dataQualityService.summary(); }

}
