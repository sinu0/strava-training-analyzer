package pl.strava.analizator.reader.domain.port;

import java.net.URI;

import pl.strava.analizator.reader.domain.Article;

public interface ArticleSourcePort {

    /** Fetches the page and extracts its article; throws {@code ArticleUnavailableException} when it cannot. */
    Article read(URI url);
}
