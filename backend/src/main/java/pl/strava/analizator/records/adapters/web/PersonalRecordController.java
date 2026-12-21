package pl.strava.analizator.records.adapters.web;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.records.application.PersonalRecordService;
import pl.strava.analizator.records.application.dto.PersonalRecordDto;
import pl.strava.analizator.records.domain.PersonalRecord;

@RestController
@RequestMapping("/api/personal-records")
@RequiredArgsConstructor
public class PersonalRecordController {

    private final PersonalRecordService recordService;

    @GetMapping
    public ResponseEntity<List<PersonalRecordDto>> getAllRecords() {
        return ResponseEntity.ok(recordService.getAllRecords().stream().map(this::toDto).toList());
    }

    private PersonalRecordDto toDto(PersonalRecord rec) {
        return PersonalRecordDto.builder()
                .id(rec.getId())
                .recordType(rec.getRecordType().name())
                .recordValue(rec.getRecordValue())
                .activityId(rec.getActivityId())
                .achievedAt(rec.getAchievedAt())
                .previousValue(rec.getPreviousValue())
                .improvementPercent(rec.getImprovementPercent())
                .label(rec.getRecordType().label())
                .unit(rec.getRecordType().unit())
                .build();
    }
}
