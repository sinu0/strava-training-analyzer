package pl.strava.analizator.reader.domain;

import java.util.List;

/** Readable text of a web page: title, site and the article body as plain-text blocks (no markup, no images). */
public record Article(String title, String siteName, String url, List<ArticleBlock> blocks) {

    public Article {
        blocks = List.copyOf(blocks);
    }
}
