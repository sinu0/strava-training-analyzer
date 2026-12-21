package pl.strava.analizator.reader.adapters.http;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

import pl.strava.analizator.reader.domain.Article;
import pl.strava.analizator.reader.domain.ArticleBlock;
import pl.strava.analizator.reader.domain.ArticleBlock.Kind;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;
import pl.strava.analizator.reader.domain.ArticleUnavailableException.Reason;

/**
 * Finds the article in a parsed page: {@code <article>} or {@code <main>} if present, else the element holding the
 * most paragraph text; returns headings, paragraphs, quotes and list items as plain text.
 */
final class ArticleExtractor {

    private static final String NOISE = "script,style,noscript,template,iframe,svg,canvas,form,button,nav,header,footer,aside,"
            + "[aria-hidden=true],[hidden],sup.reference,.mw-editsection,[role=navigation],[role=banner],[role=contentinfo],[role=complementary]";
    private static final String BLOCKS = "h1,h2,h3,h4,p,blockquote,li";
    private static final int MIN_TEXT_CHARS = 200;
    private static final int MAX_BLOCKS = 2_000;

    private ArticleExtractor() {
    }

    static Article extract(Document doc, String url) {
        String title = meta(doc, "og:title").orElseGet(() -> doc.title().isBlank() ? firstHeading(doc) : doc.title()).strip();
        String siteName = meta(doc, "og:site_name").orElseGet(() -> doc.location().isBlank() ? "" : hostOf(doc.location()));
        doc.select(NOISE).remove();

        Element root = root(doc);
        List<ArticleBlock> blocks = new ArrayList<>();
        int chars = 0;
        for (Element element : root.select(BLOCKS)) {
            if (blocks.size() >= MAX_BLOCKS) break;
            // a paragraph inside a quote or list item is already part of that block's text
            if (element.parents().stream().anyMatch(p -> p.nameIs("blockquote") || p.nameIs("li"))) continue;
            String text = element.text().strip();
            if (text.isEmpty()) continue;
            Kind kind = switch (element.tagName()) {
                case "h1", "h2", "h3", "h4" -> Kind.HEADING;
                case "blockquote" -> Kind.QUOTE;
                case "li" -> Kind.LIST_ITEM;
                default -> Kind.PARAGRAPH;
            };
            // the page title repeated as the first heading adds nothing
            if (blocks.isEmpty() && kind == Kind.HEADING && text.equals(title)) continue;
            blocks.add(new ArticleBlock(kind, text));
            if (kind != Kind.HEADING) chars += text.length();
        }
        if (chars < MIN_TEXT_CHARS) {
            throw new ArticleUnavailableException(Reason.NOTHING_READABLE, "No article text found");
        }
        return new Article(title, siteName, url, blocks);
    }

    private static Element root(Document doc) {
        Optional<Element> article = doc.select("article").stream().max(Comparator.comparingInt(ArticleExtractor::paragraphChars));
        if (article.isPresent() && paragraphChars(article.get()) >= MIN_TEXT_CHARS) return article.get();
        Element main = doc.selectFirst("main, [role=main]");
        if (main != null && paragraphChars(main) >= MIN_TEXT_CHARS) return main;
        // the parent with the most direct paragraph text is the body of a page without semantic markup
        // one pass, each paragraph counted once (summing siblings per paragraph was quadratic on long flat pages);
        // jsoup elements compare by identity, insertion order keeps the first parent on a tie
        Map<Element, Integer> byParent = new LinkedHashMap<>();
        for (Element p : doc.select("p")) {
            Element parent = p.parent();
            if (parent != null) byParent.merge(parent, p.text().length(), Integer::sum);
        }
        return byParent.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(doc.body());
    }

    private static int paragraphChars(Element element) {
        Elements paragraphs = element.select("p");
        return paragraphs.stream().mapToInt(p -> p.text().length()).sum();
    }

    private static Optional<String> meta(Document doc, String property) {
        Element el = doc.selectFirst("meta[property=" + property + "]");
        return el == null || el.attr("content").isBlank() ? Optional.empty() : Optional.of(el.attr("content"));
    }

    private static String firstHeading(Document doc) {
        Element h1 = doc.selectFirst("h1");
        return h1 == null ? "" : h1.text();
    }

    private static String hostOf(String location) {
        try {
            String host = java.net.URI.create(location).getHost();
            return host == null ? "" : host.replaceFirst("^www\\.", "");
        } catch (IllegalArgumentException e) {
            return "";
        }
    }
}
