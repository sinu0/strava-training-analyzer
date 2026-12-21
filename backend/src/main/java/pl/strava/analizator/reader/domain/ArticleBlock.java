package pl.strava.analizator.reader.domain;

public record ArticleBlock(Kind kind, String text) {

    public enum Kind { HEADING, PARAGRAPH, QUOTE, LIST_ITEM }
}
