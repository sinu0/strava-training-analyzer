package pl.strava.analizator.ai.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.ai.application.dto.AiProviderDto;
import pl.strava.analizator.ai.application.dto.AiProviderUpdateDto;
import pl.strava.analizator.ai.domain.AiConnectionCheck;
import pl.strava.analizator.ai.domain.port.AiModelPort;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.port.AiProviderConfigRepository;

@ExtendWith(MockitoExtension.class)
class AiProviderConfigServiceTest {

    private static final String URL = "https://api.example.com/v1";

    @Mock private AiProviderConfigRepository repository;
    @Mock private AiModelPort model;
    @InjectMocks private AiProviderConfigService service;

    @Test
    void nothingSavedYet() {
        when(repository.find()).thenReturn(Optional.empty());

        assertThat(service.get().getBaseUrl()).isNull();
        assertThat(service.get().isApiKeySaved()).isFalse();
        assertThatThrownBy(service::check).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void savesTrimmedValues() {
        AiProviderDto dto = service.save(new AiProviderUpdateDto(" " + URL + "/ ", " model-1 ", " key-1\n"));

        AiProviderConfig saved = saved();
        assertThat(saved.getBaseUrl()).isEqualTo(URL);
        assertThat(saved.getModel()).isEqualTo("model-1");
        assertThat(saved.getApiKey()).isEqualTo("key-1");
        assertThat(dto.isApiKeySaved()).isTrue();
    }

    @Test
    void blankKeyKeepsTheSavedOne() {
        savedBefore("key-1");

        service.save(new AiProviderUpdateDto(URL, "model-2", ""));

        assertThat(saved().getApiKey()).isEqualTo("key-1");
    }

    @Test
    void anotherAddressNeverGetsTheSavedKey() {
        savedBefore("key-1");

        AiProviderDto dto = service.save(new AiProviderUpdateDto("https://other.example.com/v1", "model-1", null));

        assertThat(saved().getApiKey()).isNull();
        assertThat(dto.isApiKeySaved()).isFalse();
    }

    @Test
    void plainHttpOnlyWithoutKey() {
        String local = "http://ollama:11434/v1";
        assertThatThrownBy(() -> service.save(new AiProviderUpdateDto(local, "m", "key-1")))
                .isInstanceOf(IllegalArgumentException.class);
        verify(repository, never()).save(any());

        service.save(new AiProviderUpdateDto(local, "qwen2.5:7b", null));
        assertThat(saved().hasApiKey()).isFalse();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "api.example.com", "ftp://example.com", "file:///etc/passwd", "https://", "https://user:pass@example.com",
            "https://example.com/v1?x=1", "https://exa mple.com"})
    void rejectsWrongAddress(String url) {
        assertThatThrownBy(() -> service.save(new AiProviderUpdateDto(url, "m", null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsMissingModelAndKeyWithLineBreak() {
        assertThatThrownBy(() -> service.save(new AiProviderUpdateDto(URL, " ", "key-1")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.save(new AiProviderUpdateDto(URL, "m", "key\nX-Other: 1")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageNotContaining("X-Other");
    }

    @Test
    void checksTheSavedProvider() {
        savedBefore("key-1");
        when(model.check(any())).thenReturn(new AiConnectionCheck(AiConnectionCheck.Status.BAD_KEY, "invalid key"));

        assertThat(service.check().getStatus()).isEqualTo(AiConnectionCheck.Status.BAD_KEY);
        assertThat(service.check().getMessage()).isEqualTo("invalid key");
    }

    private void savedBefore(String key) {
        lenient().when(repository.find()).thenReturn(Optional.of(new AiProviderConfig(URL, "model-1", key, false)));
    }

    private AiProviderConfig saved() {
        ArgumentCaptor<AiProviderConfig> captor = ArgumentCaptor.forClass(AiProviderConfig.class);
        verify(repository).save(captor.capture());
        return captor.getValue();
    }

    @Test
    void consentToSendDataStaysWithTheAddress() {
        when(repository.find()).thenReturn(Optional.of(new AiProviderConfig(URL, "model-1", "key-1", true)));

        assertThat(service.save(new AiProviderUpdateDto(URL, "model-2", null)).isTextsEnabled()).isTrue();
        assertThat(service.save(new AiProviderUpdateDto("https://other.example.com/v1", "model-2", "key-2")).isTextsEnabled()).isFalse();
    }

    @Test
    void switchingTheTextsKeepsTheProvider() {
        when(repository.find()).thenReturn(Optional.of(new AiProviderConfig(URL, "model-1", "key-1", false)));

        assertThat(service.enableTexts(true).isTextsEnabled()).isTrue();
        AiProviderConfig saved = saved();
        assertThat(saved.isTextsEnabled()).isTrue();
        assertThat(saved.getApiKey()).isEqualTo("key-1");
    }

    @Test
    void textsNeedAProvider() {
        when(repository.find()).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.enableTexts(true)).isInstanceOf(IllegalStateException.class);
    }
}
