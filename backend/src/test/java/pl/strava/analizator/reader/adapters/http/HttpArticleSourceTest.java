package pl.strava.analizator.reader.adapters.http;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

import pl.strava.analizator.reader.domain.Article;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;
import pl.strava.analizator.reader.domain.ArticleUnavailableException.Reason;

class HttpArticleSourceTest {

    private static final String PAGE = "<html><head><title>Ride easy</title></head><body><article><p>"
            + "A".repeat(120) + "</p><p>" + "B".repeat(120) + "</p></article></body></html>";

    private WireMockServer wireMock;
    private HttpArticleSource source;

    /** WireMock runs on localhost: the test guard lets it through and blocks one named host instead. */
    private static final class TestGuard extends PublicAddressGuard {
        @Override
        public boolean isPublic(String host) {
            return !host.equals("blocked.test");
        }
    }

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        source = new HttpArticleSource(HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build(), new TestGuard(), Duration.ofSeconds(1));
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    private URI url(String path) {
        return URI.create("http://localhost:" + wireMock.port() + path);
    }

    @Test
    void readsAnHtmlPageAndFollowsRedirects() {
        wireMock.stubFor(get(urlEqualTo("/old")).willReturn(aResponse().withStatus(301).withHeader("Location", "/new")));
        wireMock.stubFor(get(urlEqualTo("/new")).willReturn(aResponse().withHeader("Content-Type", "text/html; charset=utf-8").withBody(PAGE)));

        Article article = source.read(url("/old"));

        assertThat(article.title()).isEqualTo("Ride easy");
        assertThat(article.url()).endsWith("/new");
        assertThat(article.blocks()).hasSize(2);
    }

    @Test
    void aRedirectToABlockedHostIsRefused() {
        wireMock.stubFor(get(urlEqualTo("/go")).willReturn(aResponse().withStatus(302).withHeader("Location", "http://blocked.test/admin")));

        assertReason(() -> source.read(url("/go")), Reason.BLOCKED_ADDRESS);
    }

    @Test
    void reportsNonHtmlMissingAndOversizedPages() {
        wireMock.stubFor(get(urlEqualTo("/file.pdf")).willReturn(aResponse().withHeader("Content-Type", "application/pdf").withBody("%PDF")));
        wireMock.stubFor(get(urlEqualTo("/gone")).willReturn(aResponse().withStatus(404)));
        wireMock.stubFor(get(urlEqualTo("/huge")).willReturn(aResponse().withHeader("Content-Type", "text/html").withBody("x".repeat(3 * 1024 * 1024 + 10))));

        assertReason(() -> source.read(url("/file.pdf")), Reason.NOT_HTML);
        assertReason(() -> source.read(url("/gone")), Reason.FETCH_FAILED);
        assertReason(() -> source.read(url("/huge")), Reason.TOO_LARGE);
    }

    @Test
    void aPageThatTricklesInPastTheDeadlineFails() {
        wireMock.stubFor(get(urlEqualTo("/slow")).willReturn(aResponse().withHeader("Content-Type", "text/html")
                .withBody(PAGE).withChunkedDribbleDelay(10, 4_000)));
        long started = System.nanoTime();

        assertReason(() -> source.read(URI.create(wireMock.baseUrl() + "/slow")), Reason.FETCH_FAILED);
        assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(3));
    }

    @Test
    void oddCharsetsAndRedirectsGetReaderCodes() {
        wireMock.stubFor(get(urlEqualTo("/charset")).willReturn(aResponse().withHeader("Content-Type", "text/html; charset='bogus-9'").withBody(PAGE)));
        wireMock.stubFor(get(urlEqualTo("/nowhere")).willReturn(aResponse().withStatus(302)));
        wireMock.stubFor(get(urlEqualTo("/badlocation")).willReturn(aResponse().withStatus(302).withHeader("Location", "/x y")));

        assertThat(source.read(URI.create(wireMock.baseUrl() + "/charset")).title()).isEqualTo("Ride easy");
        assertReason(() -> source.read(URI.create(wireMock.baseUrl() + "/nowhere")), Reason.FETCH_FAILED);
        assertReason(() -> source.read(URI.create(wireMock.baseUrl() + "/badlocation")), Reason.INVALID_URL);
    }

    private static void assertReason(Runnable call, Reason reason) {
        assertThatThrownBy(call::run).isInstanceOf(ArticleUnavailableException.class)
                .extracting(e -> ((ArticleUnavailableException) e).reason()).isEqualTo(reason);
    }
}
