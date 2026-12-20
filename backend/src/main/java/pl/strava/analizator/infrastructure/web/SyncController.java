package pl.strava.analizator.infrastructure.web;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ActivityRecalculationService;
import pl.strava.analizator.application.DailyMetricsService;
import pl.strava.analizator.application.StravaRepairService;
import pl.strava.analizator.application.StravaSyncService;

@RestController
@RequestMapping("/api/sync")
@RequiredArgsConstructor
public class SyncController {

    private final StravaSyncService syncService;
    private final StravaRepairService repairService;
    private final DailyMetricsService dailyMetricsService;
    private final ActivityRecalculationService recalculationService;

    @PostMapping("/strava/full")
    public ResponseEntity<StravaSyncService.SyncStatus> fullSync() {
        StravaSyncService.SyncStatus status = syncService.syncFull();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(status);
    }

    @PostMapping("/strava/recent")
    public ResponseEntity<StravaSyncService.SyncStatus> recentSync() {
        StravaSyncService.SyncStatus status = syncService.syncRecent();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(status);
    }

    @GetMapping("/strava/check")
    public ResponseEntity<StravaSyncService.NewActivitiesCheck> checkNewActivities() {
        return ResponseEntity.ok(syncService.checkForNewActivities());
    }

    @PostMapping("/strava/photos")
    public ResponseEntity<StravaSyncService.SyncStatus> syncActivityPhotos() {
        StravaSyncService.SyncStatus status = repairService.syncActivityPhotos();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(status);
    }

    @PostMapping("/strava/resync-streams")
    public ResponseEntity<StravaSyncService.SyncStatus> resyncStreams() {
        StravaSyncService.SyncStatus status = repairService.resyncStreams();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(status);
    }

    @GetMapping("/status")
    public ResponseEntity<StravaSyncService.SyncStatus> syncStatus() {
        return ResponseEntity.ok(syncService.getLastSyncStatus());
    }

    @GetMapping("/auto-sync-config")
    public ResponseEntity<StravaSyncService.AutoSyncConfig> getAutoSyncConfig() {
        return ResponseEntity.ok(syncService.getAutoSyncConfig());
    }

    @PutMapping("/auto-sync-config")
    public ResponseEntity<StravaSyncService.AutoSyncConfig> updateAutoSyncConfig(@RequestBody Map<String, Integer> body) {
        Integer minutes = body.get("intervalMinutes");
        if (minutes == null || minutes < 1 || minutes > 1440) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(syncService.updateAutoSyncConfig(minutes));
    }

    @PostMapping("/recalculate-metrics")
    public ResponseEntity<Void> recalculateMetrics() {
        dailyMetricsService.recalculateAll();
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/recalculate-activity-metrics")
    public ResponseEntity<Void> recalculateActivityMetrics() {
        recalculationService.recalculateAllActivityMetrics();
        return ResponseEntity.noContent().build();
    }
}
