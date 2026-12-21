package pl.strava.analizator.infrastructure.web;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.application.StravaSyncService;

@RestController
@RequestMapping("/api/sync")
@RequiredArgsConstructor
public class SyncController {

    private final StravaSyncService syncService;

    @GetMapping("/strava/check")
    public ResponseEntity<StravaSyncService.NewActivitiesCheck> checkNewActivities() {
        return ResponseEntity.ok(syncService.checkForNewActivities());
    }

    @GetMapping("/status")
    public ResponseEntity<SyncStatus> syncStatus() {
        return ResponseEntity.ok(syncService.getLastSyncStatus());
    }

    @GetMapping("/auto-sync-config")
    public ResponseEntity<StravaSyncService.AutoSyncConfig> getAutoSyncConfig() {
        return ResponseEntity.ok(syncService.getAutoSyncConfig());
    }

    @PutMapping("/auto-sync-config")
    public ResponseEntity<StravaSyncService.AutoSyncConfig> updateAutoSyncConfig(@RequestBody pl.strava.analizator.application.dto.AutoSyncConfigRequest body) {
        Integer minutes = body.getIntervalMinutes();
        if (minutes == null || minutes < 1 || minutes > 1440) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(syncService.updateAutoSyncConfig(minutes));
    }
}
