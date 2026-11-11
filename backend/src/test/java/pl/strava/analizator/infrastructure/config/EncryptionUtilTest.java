package pl.strava.analizator.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class EncryptionUtilTest {

    private static final String HEX_KEY = "8f3c1a9e0b7d4c62a5e1f09d3b6c7a48";
    private static final String OLD_KEY = EncryptionUtil.PUBLIC_DEFAULT_KEY;
    private final EncryptionUtil util = new EncryptionUtil(HEX_KEY);

    @Test
    void encryptDecryptRoundtrip() {
        String original = "test-access-token-12345";
        String encrypted = util.encrypt(original);
        String decrypted = util.decrypt(encrypted);

        assertThat(decrypted).isEqualTo(original);
        assertThat(encrypted).isNotEqualTo(original);
    }

    @Test
    void encryptProducesDifferentCiphertextEachTime() {
        String original = "same-token";
        String encrypted1 = util.encrypt(original);
        String encrypted2 = util.encrypt(original);

        assertThat(encrypted1).isNotEqualTo(encrypted2);
        assertThat(util.decrypt(encrypted1)).isEqualTo(original);
        assertThat(util.decrypt(encrypted2)).isEqualTo(original);
    }

    @Test
    void nullInputReturnsNull() {
        assertThat(util.encrypt(null)).isNull();
        assertThat(util.decrypt(null)).isNull();
    }

    @Test
    void handlesEmptyString() {
        String encrypted = util.encrypt("");
        assertThat(util.decrypt(encrypted)).isEmpty();
    }

    @Test
    void rejectsAMissingMalformedOrPublicKeyAtStartup() {
        assertThatThrownBy(() -> new EncryptionUtil("")).hasMessageContaining("ENCRYPTION_KEY is not set");
        assertThatThrownBy(() -> new EncryptionUtil("change-me-random-32-byte-hex-key")).hasMessageContaining("32, 48 or 64 hex");
        assertThatThrownBy(() -> new EncryptionUtil("abcd")).hasMessageContaining("32, 48 or 64 hex");
        assertThatThrownBy(() -> new EncryptionUtil(OLD_KEY)).hasMessageContaining("public default");
    }

    @Test
    void acceptsAes128192And256Keys() {
        for (String key : new String[]{HEX_KEY, HEX_KEY + "0123456789abcdef", HEX_KEY + HEX_KEY}) {
            EncryptionUtil keyed = new EncryptionUtil(key);
            assertThat(keyed.decrypt(keyed.encrypt("token"))).isEqualTo("token");
        }
    }

    @Test
    void readsValuesWrittenWithThePreviousKeyAndRewritesThem() {
        String legacy = EncryptionUtil.withKeyForMigration(OLD_KEY).encrypt("strava-refresh");
        EncryptionUtil rotated = new EncryptionUtil(HEX_KEY, OLD_KEY);

        assertThat(rotated.decrypt(legacy)).isEqualTo("strava-refresh");
        String rewritten = rotated.reencryptIfPrevious(legacy);
        assertThat(rewritten).isNotNull();
        assertThat(util.decrypt(rewritten)).isEqualTo("strava-refresh");
        assertThat(rotated.reencryptIfPrevious(rewritten)).isNull(); // already on the current key
    }
}
