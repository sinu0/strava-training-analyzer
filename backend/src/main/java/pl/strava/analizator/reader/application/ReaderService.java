package pl.strava.analizator.reader.application;

import java.net.URI;
import java.net.URISyntaxException;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.reader.application.dto.ReaderArticleDto;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;
import pl.strava.analizator.reader.domain.ArticleUnavailableException.Reason;
import pl.strava.analizator.reader.domain.port.ArticleSourcePort;

/** Reader mode of the trainer cockpit: a web page as large plain text, for pages that refuse to be embedded. */
@Service
@RequiredArgsConstructor
public class ReaderService {

    private static final int MAX_URL_LENGTH = 2048;

    private final ArticleSourcePort source;

    public ReaderArticleDto read(String url) {
        return ReaderArticleDto.from(source.read(parse(url)));
    }

    static URI parse(String url) {
        if (url == null || url.isBlank() || url.length() > MAX_URL_LENGTH) {
            throw new ArticleUnavailableException(Reason.INVALID_URL, "Missing or too long address");
        }
        try {
            URI uri = new URI(url.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
            if (!(scheme.equals("http") || scheme.equals("https")) || uri.getHost() == null || uri.getUserInfo() != null) {
                throw new ArticleUnavailableException(Reason.INVALID_URL, "Only http(s) addresses with a host");
            }
            return uri;
        } catch (URISyntaxException e) {
            throw new ArticleUnavailableException(Reason.INVALID_URL, "Malformed address");
        }
    }
}
