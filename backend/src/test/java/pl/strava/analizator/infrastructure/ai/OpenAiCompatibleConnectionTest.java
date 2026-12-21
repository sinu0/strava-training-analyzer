package pl.strava.analizator.infrastructure.ai;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.wireMockConfig;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.junit5.WireMockExtension;

import pl.strava.analizator.domain.ai.AiConnectionCheck;
import pl.strava.analizator.domain.ai.AiConnectionCheck.Status;
import pl.strava.analizator.domain.ai.AiProviderConfig;

class OpenAiCompatibleConnectionTest {

    @RegisterExtension
    static WireMockExtension server = WireMockExtension.newInstance().options(wireMockConfig().dynamicPort()).build();

    private final OpenAiCompatibleConnection connection =
            new OpenAiCompatibleConnection(new RestTemplateBuilder(), new ObjectMapper());

    @Test
    void sendsKeyAndModel() {
        respond(200, "{\"choices\":[{\"message\":{\"content\":\"ok\"}}]}");

        assertThat(check("key-1").status()).isEqualTo(Status.OK);
        server.verify(postRequestedFor(urlEqualTo("/v1/chat/completions"))
                .withHeader("Authorization", equalTo("Bearer key-1"))
                .withRequestBody(matchingJsonPath("$.model", equalTo("model-1"))));
    }

    @Test
    void noKeyNoHeader() {
        respond(200, "{\"choices\":[{}]}");

        assertThat(check(null).status()).isEqualTo(Status.OK);
        server.verify(postRequestedFor(urlEqualTo("/v1/chat/completions")).withoutHeader("Authorization"));
    }

    @ParameterizedTest
    @CsvSource({"400,REJECTED", "401,BAD_KEY", "403,BAD_KEY", "404,NOT_FOUND", "429,REJECTED", "500,UNREACHABLE"})
    void explainsRefusals(int http, Status expected) {
        respond(http, "{\"error\":{\"message\":\"Your credit balance is too low\"}}");

        assertThat(check("key-1")).isEqualTo(new AiConnectionCheck(expected, "Your credit balance is too low"));
    }

    @Test
    void doesNotPassOnForeignContent() {
        respond(400, "<html>secret of another service</html>");
        assertThat(check(null)).isEqualTo(new AiConnectionCheck(Status.REJECTED, null));

        respond(200, "{\"secret\":1}");
        assertThat(check(null)).isEqualTo(new AiConnectionCheck(Status.NOT_FOUND, null));
    }

    @Test
    void serverDown() {
        AiProviderConfig nobody = new AiProviderConfig("http://localhost:1/v1", "model-1", null);

        assertThat(connection.check(nobody).status()).isEqualTo(Status.UNREACHABLE);
    }

    private AiConnectionCheck check(String key) {
        return connection.check(new AiProviderConfig(server.baseUrl() + "/v1", "model-1", key));
    }

    private void respond(int status, String body) {
        server.stubFor(post(urlEqualTo("/v1/chat/completions")).willReturn(
                aResponse().withStatus(status).withHeader("Content-Type", "application/json").withBody(body)));
    }
}
