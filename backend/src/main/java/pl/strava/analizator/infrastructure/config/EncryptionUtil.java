package pl.strava.analizator.infrastructure.config;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Set;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * AES-GCM for secrets at rest (Strava tokens, secrets saved in Settings).
 * An optional previous key lets a key rotation read old values; {@link EncryptionKeyRotation} rewrites them.
 */
@Component
public class EncryptionUtil {

    /** Shipped in application.yml before 2026-11; anyone can read data encrypted with it. */
    public static final String PUBLIC_DEFAULT_KEY = "0123456789abcdef0123456789abcdef";

    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final int GCM_TAG_LENGTH = 128;
    private static final int IV_LENGTH = 12;
    private static final Set<Integer> HEX_LENGTHS = Set.of(32, 48, 64);

    private final SecretKeySpec keySpec;
    private final SecretKeySpec previousKeySpec;

    public EncryptionUtil(String hexKey) {
        this(hexKey, null);
    }

    @Autowired
    public EncryptionUtil(@Value("${app.encryption-key:}") String hexKey,
                          @Value("${app.encryption-key-previous:}") String previousHexKey) {
        if (hexKey != null && PUBLIC_DEFAULT_KEY.equalsIgnoreCase(hexKey.trim())) {
            throw new IllegalStateException("ENCRYPTION_KEY is the public default from the repository and protects nothing. "
                    + "Generate a new one (openssl rand -hex 32), set it as ENCRYPTION_KEY and move the old value to "
                    + "ENCRYPTION_KEY_PREVIOUS: stored tokens are re-encrypted on start.");
        }
        this.keySpec = toKey(hexKey, "ENCRYPTION_KEY");
        this.previousKeySpec = previousHexKey == null || previousHexKey.isBlank()
                ? null : toKey(previousHexKey, "ENCRYPTION_KEY_PREVIOUS");
    }

    private EncryptionUtil(SecretKeySpec keySpec) {
        this.keySpec = keySpec;
        this.previousKeySpec = null;
    }

    /** Reads or writes data under a legacy key (rotation, tests); skips the public-default check. */
    static EncryptionUtil withKeyForMigration(String hexKey) {
        return new EncryptionUtil(toKey(hexKey, "key"));
    }

    public boolean hasPreviousKey() {
        return previousKeySpec != null;
    }

    public String encrypt(String plaintext) {
        if (plaintext == null) {
            return null;
        }
        try {
            byte[] iv = new byte[IV_LENGTH];
            new SecureRandom().nextBytes(iv);

            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, new GCMParameterSpec(GCM_TAG_LENGTH, iv));

            byte[] encrypted = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));

            byte[] combined = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);

            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            throw new IllegalStateException("Encryption failed", e);
        }
    }

    public String decrypt(String ciphertext) {
        if (ciphertext == null) {
            return null;
        }
        try {
            return decryptWith(keySpec, ciphertext);
        } catch (GeneralSecurityException | IllegalArgumentException current) {
            if (previousKeySpec != null) {
                try {
                    return decryptWith(previousKeySpec, ciphertext);
                } catch (GeneralSecurityException | IllegalArgumentException ignored) {
                    // fall through: neither key fits
                }
            }
            throw new IllegalStateException("Decryption failed", current);
        }
    }

    /** New ciphertext under the current key when the value was written with the previous key, otherwise null. */
    public String reencryptIfPrevious(String ciphertext) {
        if (ciphertext == null || previousKeySpec == null) {
            return null;
        }
        try {
            decryptWith(keySpec, ciphertext);
            return null;
        } catch (GeneralSecurityException | IllegalArgumentException notCurrent) {
            try {
                return encrypt(decryptWith(previousKeySpec, ciphertext));
            } catch (GeneralSecurityException | IllegalArgumentException e) {
                throw new IllegalStateException("Value matches neither the current nor the previous encryption key", e);
            }
        }
    }

    private static String decryptWith(SecretKeySpec key, String ciphertext) throws GeneralSecurityException {
        byte[] combined = Base64.getDecoder().decode(ciphertext);
        if (combined.length <= IV_LENGTH) {
            throw new GeneralSecurityException("Ciphertext too short");
        }
        byte[] iv = new byte[IV_LENGTH];
        System.arraycopy(combined, 0, iv, 0, iv.length);
        byte[] encrypted = new byte[combined.length - iv.length];
        System.arraycopy(combined, iv.length, encrypted, 0, encrypted.length);

        Cipher cipher = Cipher.getInstance(ALGORITHM);
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_LENGTH, iv));
        return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    }

    private static SecretKeySpec toKey(String hex, String name) {
        if (hex == null || hex.isBlank()) {
            throw new IllegalStateException(name + " is not set (generate one with: openssl rand -hex 32)");
        }
        String value = hex.trim();
        if (!HEX_LENGTHS.contains(value.length()) || !value.matches("[0-9a-fA-F]+")) {
            throw new IllegalStateException(name + " must be 32, 48 or 64 hex characters (AES-128/192/256)");
        }
        byte[] bytes = new byte[value.length() / 2];
        for (int i = 0; i < value.length(); i += 2) {
            bytes[i / 2] = (byte) Integer.parseInt(value.substring(i, i + 2), 16);
        }
        return new SecretKeySpec(bytes, "AES");
    }
}
