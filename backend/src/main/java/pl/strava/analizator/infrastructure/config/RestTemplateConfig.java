package pl.strava.analizator.infrastructure.config;

import java.time.Duration;

import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestTemplate;

@Configuration
public class RestTemplateConfig {

    @Bean
    public RestTemplate restTemplate(RestTemplateBuilder builder) {
        // no timeout = a stalled external call (Strava, weather, cloud LLM) hangs the job thread forever;
        // 5 min read leaves room for slow LLM responses (Ollama and the ML sidecar have their own templates)
        return builder.connectTimeout(Duration.ofSeconds(10)).readTimeout(Duration.ofMinutes(5)).build();
    }
}
