// The AI provider saved in Settings → AI of the local stack: address, model and key (decrypted with ENCRYPTION_KEY).
import { execFileSync } from 'node:child_process';
import { createDecipheriv } from 'node:crypto';

const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Same format as the backend's EncryptionUtil: base64(iv + ciphertext + tag), AES-GCM. */
export function decrypt(value, hexKey) {
  const key = Buffer.from(hexKey, 'hex');
  const data = Buffer.from(value, 'base64');
  const decipher = createDecipheriv(`aes-${key.length * 8}-gcm`, key, data.subarray(0, IV_BYTES));
  decipher.setAuthTag(data.subarray(-TAG_BYTES));
  return decipher.update(data.subarray(IV_BYTES, -TAG_BYTES), undefined, 'utf8') + decipher.final('utf8');
}

export function savedProvider(encryptionKey) {
  const sql = "select json_object_agg(config_key, config_value) from app_config where config_key like 'ai.provider.%'";
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'db', 'psql', '-U', 'sa_user', '-d', 'strava_analizator', '-tAc', sql], { encoding: 'utf8' });
  const row = JSON.parse(out.trim() || 'null');
  if (!row) throw new Error('no AI provider saved: Settings → AI → AI provider');
  const secret = row['ai.provider.api_key'];
  if (secret && !encryptionKey) throw new Error('ENCRYPTION_KEY is empty: run node with --env-file=.env');
  return { baseUrl: row['ai.provider.base_url'], model: row['ai.provider.model'], apiKey: secret && decrypt(secret, encryptionKey) };
}
