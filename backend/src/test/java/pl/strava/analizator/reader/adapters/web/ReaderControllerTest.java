package pl.strava.analizator.reader.adapters.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.reader.application.ReaderService;
import pl.strava.analizator.reader.application.dto.ReaderArticleDto;
import pl.strava.analizator.reader.application.dto.ReaderBlockDto;
import pl.strava.analizator.reader.domain.ArticleUnavailableException;
import pl.strava.analizator.reader.domain.ArticleUnavailableException.Reason;

@WebMvcTest(ReaderController.class)
@Import(ReaderControllerTest.TestSecurityConfig.class)
class ReaderControllerTest {

    @Autowired private MockMvc mockMvc;
    @MockitoBean private ReaderService readerService;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void returnsTheArticle() throws Exception {
        when(readerService.read("https://example.org/a")).thenReturn(
                new ReaderArticleDto("Title", "example.org", "https://example.org/a", List.of(new ReaderBlockDto("PARAGRAPH", "Text"))));

        mockMvc.perform(get("/api/v2/reader").param("url", "https://example.org/a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Title"))
                .andExpect(jsonPath("$.blocks[0].kind").value("PARAGRAPH"))
                .andExpect(jsonPath("$.blocks[0].text").value("Text"));
    }

    @Test
    void explainsAnUnreadablePageWithAReasonCode() throws Exception {
        when(readerService.read("http://192.168.0.1/"))
                .thenThrow(new ArticleUnavailableException(Reason.BLOCKED_ADDRESS, "Address is not public"));

        mockMvc.perform(get("/api/v2/reader").param("url", "http://192.168.0.1/"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("BLOCKED_ADDRESS"));
    }
}
