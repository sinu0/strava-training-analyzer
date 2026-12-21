package pl.strava.analizator.reader.adapters.http;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.jsoup.Jsoup;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.reader.domain.Article;
import pl.strava.analizator.reader.domain.ArticleBlock;
import pl.strava.analizator.reader.domain.ArticleBlock.Kind;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;

class ArticleExtractorTest {

    private static final String LONG = "Zone two riding builds the aerobic base that every harder session stands on, and it does so "
            + "without the fatigue that makes the next day worse. ";

    @Test
    void takesTheArticleWithoutNavigationAndKeepsBlockKinds() {
        String html = """
                <html><head><title>Fallback</title><meta property="og:title" content="Why zone 2">
                <meta property="og:site_name" content="Cycling Weekly"></head><body>
                <nav><p>Home · News · Shop</p></nav>
                <article><h1>Why zone 2</h1><p>%s<sup class="reference">[1]</sup></p><h2>How long</h2><p>%s</p>
                <ul><li><p>Ninety minutes</p></li><li>Steady cadence</li></ul><blockquote><p>Easy is hard.</p></blockquote>
                <script>track()</script></article>
                <footer><p>Copyright</p></footer></body></html>""".formatted(LONG, LONG);

        Article article = ArticleExtractor.extract(Jsoup.parse(html, "https://www.cyclingweekly.com/a"), "https://www.cyclingweekly.com/a");

        assertThat(article.title()).isEqualTo("Why zone 2");
        assertThat(article.siteName()).isEqualTo("Cycling Weekly");
        assertThat(article.blocks()).containsExactly(
                new ArticleBlock(Kind.PARAGRAPH, LONG.strip()),
                new ArticleBlock(Kind.HEADING, "How long"),
                new ArticleBlock(Kind.PARAGRAPH, LONG.strip()),
                new ArticleBlock(Kind.LIST_ITEM, "Ninety minutes"),
                new ArticleBlock(Kind.LIST_ITEM, "Steady cadence"),
                new ArticleBlock(Kind.QUOTE, "Easy is hard."));
    }

    @Test
    void withoutSemanticMarkupPicksTheParentWithTheMostParagraphText() {
        String html = "<html><head><title>Plain page</title></head><body><div class='side'><p>Short teaser</p></div>"
                + "<div class='content'><p>" + LONG + "</p><p>" + LONG + "</p></div></body></html>";

        Article article = ArticleExtractor.extract(Jsoup.parse(html, "https://www.example.org/x"), "https://www.example.org/x");

        assertThat(article.title()).isEqualTo("Plain page");
        assertThat(article.siteName()).isEqualTo("example.org");
        assertThat(article.blocks()).hasSize(2).allMatch(b -> b.kind() == Kind.PARAGRAPH);
    }

    @Test
    @org.junit.jupiter.api.Timeout(5)
    void aLongFlatPageIsReadInLinearTime() {
        // 30k sibling paragraphs took minutes when each one summed all its siblings
        String html = "<html><body><div>" + "<p>Paragraph text here.</p>".repeat(30_000) + "</div></body></html>";

        Article article = ArticleExtractor.extract(Jsoup.parse(html, "https://flat.example/"), "https://flat.example/");

        assertThat(article.blocks()).isNotEmpty(); // capped at the extractor's block limit; the timeout is the check
    }

    @Test
    void aPageWithoutArticleTextIsNotReadable() {
        String html = "<html><body><div id='app'></div><script>render()</script><p>Loading…</p></body></html>";

        assertThatThrownBy(() -> ArticleExtractor.extract(Jsoup.parse(html, "https://spa.example/"), "https://spa.example/"))
                .isInstanceOf(ArticleUnavailableException.class)
                .extracting(e -> ((ArticleUnavailableException) e).reason())
                .isEqualTo(ArticleUnavailableException.Reason.NOTHING_READABLE);
    }
}
