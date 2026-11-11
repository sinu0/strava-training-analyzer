package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.JournalEntryDto;
import pl.strava.analizator.domain.journal.JournalEntry;
import pl.strava.analizator.domain.journal.JournalMood;
import pl.strava.analizator.domain.journal.JournalRepository;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;

@Service
@RequiredArgsConstructor
public class JournalService {

    private final JournalRepository journalRepository;
    private final ActivityRepository activityRepository;
    private final ActivityMetricRepository metricRepository;

    public JournalEntryDto getByActivityId(UUID activityId) {
        return journalRepository.findByActivityId(activityId)
                .map(this::toDto)
                .orElse(null);
    }

    public String getJournalContextForAi(int daysBack) {
        var entries = journalRepository.findByDateRange(
                LocalDate.now().minusDays(daysBack), LocalDate.now());

        if (entries.isEmpty()) return "";

        StringBuilder sb = new StringBuilder();
        for (var e : entries) {
            sb.append(e.getCreatedAt().atZone(ZoneId.systemDefault()).toLocalDate())
                    .append(" [").append(e.getMood()).append("]");
            if (e.getNote() != null && !e.getNote().isBlank()) {
                sb.append(" '").append(e.getNote()).append("'");
            }
            if (e.getTags() != null && !e.getTags().isEmpty()) {
                sb.append(" #").append(String.join(" #", e.getTags()));
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    public String getJournalMoodTrend(int daysBack) {
        var entries = journalRepository.findByDateRange(
                LocalDate.now().minusDays(daysBack), LocalDate.now());

        if (entries.isEmpty()) return "No journal data available.";

        long great = entries.stream().filter(e -> e.getMood() == JournalMood.GREAT).count();
        long good = entries.stream().filter(e -> e.getMood() == JournalMood.GOOD).count();
        long ok = entries.stream().filter(e -> e.getMood() == JournalMood.OK).count();
        long tired = entries.stream().filter(e -> e.getMood() == JournalMood.TIRED).count();
        long bad = entries.stream().filter(e -> e.getMood() == JournalMood.BAD).count();

        return String.format("GREAT:%d GOOD:%d OK:%d TIRED:%d BAD:%d", great, good, ok, tired, bad);
    }

    private JournalEntryDto toDto(JournalEntry entry) {
        return JournalEntryDto.builder()
                .id(entry.getId())
                .activityId(entry.getActivityId())
                .mood(entry.getMood() != null ? entry.getMood().name() : null)
                .note(entry.getNote())
                .tags(entry.getTags())
                .createdAt(entry.getCreatedAt())
                .updatedAt(entry.getUpdatedAt())
                .build();
    }

    private double round(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }
}
