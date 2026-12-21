package pl.strava.analizator.reader.application.dto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import pl.strava.analizator.reader.domain.Article;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class ReaderArticleDto {

    private String title;
    private String siteName;
    private String url;
    private List<ReaderBlockDto> blocks;

    public static ReaderArticleDto from(Article article) {
        return new ReaderArticleDto(article.title(), article.siteName(), article.url(),
                article.blocks().stream().map(b -> new ReaderBlockDto(b.kind().name(), b.text())).toList());
    }
}
