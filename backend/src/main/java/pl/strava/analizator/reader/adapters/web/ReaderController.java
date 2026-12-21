package pl.strava.analizator.reader.adapters.web;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.reader.application.ReaderService;
import pl.strava.analizator.reader.application.dto.ReaderArticleDto;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;

@RestController
@RequestMapping("/api/v2/reader")
@RequiredArgsConstructor
public class ReaderController {

    private final ReaderService readerService;

    @GetMapping
    public ResponseEntity<ReaderArticleDto> read(@RequestParam String url) {
        return ResponseEntity.ok(readerService.read(url));
    }

    /** 422 with a machine-readable reason: the UI explains it in the rider's language. */
    @ExceptionHandler(ArticleUnavailableException.class)
    public ResponseEntity<Map<String, Object>> unavailable(ArticleUnavailableException ex) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(Map.of("code", ex.reason().name(), "message", ex.getMessage()));
    }
}
