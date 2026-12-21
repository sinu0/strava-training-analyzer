package pl.strava.analizator.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.resource.NoResourceFoundException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private final MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new PostOnlyController())
            .setControllerAdvice(handler)
            .build();

    @RestController
    static class PostOnlyController {
        @PostMapping("/api/v2/post-only")
        void create() {
        }

        @PostMapping("/api/v2/items")
        void add(@org.springframework.web.bind.annotation.RequestBody java.util.Map<String, Object> body) {
        }

        @org.springframework.web.bind.annotation.GetMapping("/api/v2/items/{id}")
        void one(@org.springframework.web.bind.annotation.PathVariable java.util.UUID id) {
        }
    }

    @Test
    void missingStaticOrApiResourceReturnsNotFoundInsteadOfInternalError() {
        var response = handler.handleNoResource(new NoResourceFoundException(
                org.springframework.http.HttpMethod.GET, "/missing"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).containsEntry("status", 404);
    }

    @Test
    void unsupportedMethodReturnsMethodNotAllowedWithErrorBody() throws Exception {
        mockMvc.perform(get("/api/v2/post-only"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(header().string("Allow", "POST"))
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("Method Not Allowed"))
                .andExpect(jsonPath("$.message").exists())
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void malformedBodyOrBadPathValueIsTheClientsFault() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v2/items")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed request"));
        mockMvc.perform(get("/api/v2/items/not-a-uuid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for id"));
    }

    @Test
    void unknownPathReturnsNotFoundWithErrorBody() throws Exception {
        mockMvc.perform(get("/api/v2/does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"));
    }
}
