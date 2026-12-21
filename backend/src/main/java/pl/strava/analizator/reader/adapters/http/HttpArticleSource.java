package pl.strava.analizator.reader.adapters.http;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.Charset;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import pl.strava.analizator.reader.domain.Article;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;
import pl.strava.analizator.reader.domain.ArticleUnavailableException.Reason;
import pl.strava.analizator.reader.domain.port.ArticleSourcePort;

/**
 * Fetches a page with redirects followed by hand (each hop goes through the address guard), a size cap and
 * timeouts, then extracts the article.
 * shortcut: the guard resolves the host before the request and the client resolves it again (DNS rebinding could
 * slip past); acceptable for a single-user app on the home network — pin the resolved address if it ever goes public.
 */
@Component
public class HttpArticleSource implements ArticleSourcePort {

    private static final Logger log = LoggerFactory.getLogger(HttpArticleSource.class);
    private static final int MAX_REDIRECTS = 4;
    private static final int MAX_BYTES = 3 * 1024 * 1024;
    private static final String USER_AGENT = "Mozilla/5.0 (compatible; TrainingReader/1.0)";

    private static final Duration BODY_DEADLINE = Duration.ofSeconds(20);
    /** Closes a body still trickling in after the deadline: the request timeout stops counting once headers arrive. */
    private static final ScheduledExecutorService WATCHDOG = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread thread = new Thread(r, "reader-body-deadline");
        thread.setDaemon(true);
        return thread;
    });

    private final HttpClient client;
    private final PublicAddressGuard guard;
    private final Duration bodyDeadline;

    @Autowired
    public HttpArticleSource(PublicAddressGuard guard) {
        this(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).followRedirects(HttpClient.Redirect.NEVER).build(), guard, BODY_DEADLINE);
    }

    HttpArticleSource(HttpClient client, PublicAddressGuard guard, Duration bodyDeadline) {
        this.client = client;
        this.guard = guard;
        this.bodyDeadline = bodyDeadline;
    }

    @Override
    public Article read(URI url) {
        URI current = url;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            String scheme = current.getScheme() == null ? "" : current.getScheme().toLowerCase(Locale.ROOT);
            if (!(scheme.equals("http") || scheme.equals("https")) || current.getHost() == null) {
                throw new ArticleUnavailableException(Reason.INVALID_URL, "Redirect to a non-http address");
            }
            if (!guard.isPublic(current.getHost())) {
                throw new ArticleUnavailableException(Reason.BLOCKED_ADDRESS, "Address is not public: " + current.getHost());
            }
            HttpResponse<InputStream> response = send(current);
            int status = response.statusCode();
            if (status >= 300 && status < 400) {
                String location = response.headers().firstValue("Location").orElse(null);
                close(response);
                if (location == null) {
                    throw new ArticleUnavailableException(Reason.FETCH_FAILED, "Redirect without a target");
                }
                try {
                    current = current.resolve(location.strip());
                } catch (IllegalArgumentException e) {
                    throw new ArticleUnavailableException(Reason.INVALID_URL, "Invalid redirect target");
                }
                continue;
            }
            if (status != 200) {
                close(response);
                throw new ArticleUnavailableException(Reason.FETCH_FAILED, "HTTP " + status);
            }
            String type = response.headers().firstValue("Content-Type").orElse("").toLowerCase(Locale.ROOT);
            if (!type.contains("html")) {
                close(response);
                throw new ArticleUnavailableException(Reason.NOT_HTML, "Not an HTML page: " + type);
            }
            return ArticleExtractor.extract(parse(response, current, bodyDeadline), current.toString());
        }
        throw new ArticleUnavailableException(Reason.FETCH_FAILED, "Too many redirects");
    }

    private HttpResponse<InputStream> send(URI uri) {
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(15))
                .header("User-Agent", USER_AGENT)
                .header("Accept", "text/html,application/xhtml+xml")
                .GET()
                .build();
        try {
            return client.send(request, HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ArticleUnavailableException(Reason.FETCH_FAILED, "Interrupted");
        } catch (IOException | IllegalArgumentException e) {
            log.info("Reader fetch failed for {}: {}", uri.getHost(), e.getMessage());
            throw new ArticleUnavailableException(Reason.FETCH_FAILED, "Could not fetch the page");
        }
    }

    private static Document parse(HttpResponse<InputStream> response, URI uri, Duration deadline) {
        AtomicBoolean late = new AtomicBoolean();
        ScheduledFuture<?> watchdog = WATCHDOG.schedule(() -> {
            late.set(true);
            close(response);
        }, deadline.toMillis(), TimeUnit.MILLISECONDS);
        try (InputStream body = response.body()) {
            byte[] bytes = body.readNBytes(MAX_BYTES + 1);
            if (late.get()) {
                throw new ArticleUnavailableException(Reason.FETCH_FAILED, "The page took too long to load");
            }
            if (bytes.length > MAX_BYTES) {
                throw new ArticleUnavailableException(Reason.TOO_LARGE, "Page larger than " + MAX_BYTES + " bytes");
            }
            // charset from the header or the page's meta tag (jsoup detects it when given null)
            return Jsoup.parse(new java.io.ByteArrayInputStream(bytes), charsetOf(response), uri.toString());
        } catch (IOException e) {
            throw new ArticleUnavailableException(Reason.FETCH_FAILED, late.get() ? "The page took too long to load" : "Could not read the page");
        } finally {
            watchdog.cancel(false);
        }
    }

    private static String charsetOf(HttpResponse<?> response) {
        String type = response.headers().firstValue("Content-Type").orElse("");
        int at = type.toLowerCase(Locale.ROOT).indexOf("charset=");
        if (at < 0) return null;
        String name = type.substring(at + 8).replace("\"", "").replace("'", "").split(";")[0].strip();
        // an unknown or garbled charset falls back to jsoup's own detection instead of failing the page
        try {
            return Charset.isSupported(name) ? name : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static void close(HttpResponse<InputStream> response) {
        try {
            response.body().close();
        } catch (IOException e) {
            // nothing to recover: the connection is dropped either way
        }
    }
}
