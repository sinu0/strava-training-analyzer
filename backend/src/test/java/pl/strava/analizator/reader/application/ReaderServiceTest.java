package pl.strava.analizator.reader.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import pl.strava.analizator.reader.application.dto.ReaderArticleDto;
import pl.strava.analizator.reader.domain.Article;
import pl.strava.analizator.reader.domain.ArticleBlock;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;

class ReaderServiceTest {

    @Test
    void mapsTheArticleForTheApi() {
        ReaderService service = new ReaderService(url -> new Article("T", "site", url.toString(),
                List.of(new ArticleBlock(ArticleBlock.Kind.HEADING, "H"), new ArticleBlock(ArticleBlock.Kind.PARAGRAPH, "P"))));

        ReaderArticleDto dto = service.read(" https://example.org/a ");

        assertThat(dto.getUrl()).isEqualTo("https://example.org/a");
        assertThat(dto.getBlocks()).extracting("kind").containsExactly("HEADING", "PARAGRAPH");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "ftp://example.org/x", "file:///etc/passwd", "javascript:alert(1)", "https://user:pw@example.org/",
            "not a url", "/relative/path"})
    void refusesAnythingButAPlainHttpAddress(String url) {
        assertThatThrownBy(() -> ReaderService.parse(url)).isInstanceOf(ArticleUnavailableException.class);
    }

    @Test
    void acceptsHttpAndHttps() {
        assertThat(ReaderService.parse("http://example.org/a?b=c")).isEqualTo(URI.create("http://example.org/a?b=c"));
    }
}
