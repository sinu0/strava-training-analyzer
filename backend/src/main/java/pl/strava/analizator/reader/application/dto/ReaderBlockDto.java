package pl.strava.analizator.reader.application.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class ReaderBlockDto {

    @Schema(allowableValues = {"HEADING", "PARAGRAPH", "QUOTE", "LIST_ITEM"})
    private String kind;
    private String text;
}
