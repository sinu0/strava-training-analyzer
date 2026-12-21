// Self-check of the API client against a local fake server: node scripts/ai-eval/client.test.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { ask } from './client.mjs';
import { createCipheriv } from 'node:crypto';
import { messages } from './prompt.mjs';
import { decrypt } from './saved-provider.mjs';

const requests = [];
const replies = [];
const server = createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  requests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) });
  const { status = 200, json } = replies.shift();
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(json));
}).listen(0, '127.0.0.1');
await once(server, 'listening');

const completion = (content, finish_reason = 'stop') => ({ json: { choices: [{ message: { content }, finish_reason }], usage: { prompt_tokens: 10, completion_tokens: 5 } } });
const good = JSON.stringify({ summary: 'Spokojny dzień.', points: ['a', 'b'] });
const request = { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, model: 'm', messages: [], retryDelayMs: 1 };

try {
  replies.push(completion(good));
  const hosted = await ask({ ...request, apiKey: 'secret' });
  assert.deepEqual(hosted.parsed, JSON.parse(good));
  assert.deepEqual(hosted.tokens, { input: 10, output: 5 });
  assert.equal(requests[0].url, '/v1/chat/completions');
  assert.equal(requests[0].auth, 'Bearer secret');
  assert.ok(!('temperature' in requests[0].body), 'hosted models get no sampling settings');

  replies.push(completion(good));
  await ask(request);
  assert.equal(requests[1].auth, undefined, 'no key, no header');
  assert.equal(requests[1].body.temperature, 0.2, 'local runs are repeatable');

  replies.push(completion('{"summary":"x"}'), completion('not json'), completion(good, 'length'));
  for (const why of ['missing points', 'not JSON', 'cut short']) assert.equal((await ask(request)).parsed, null, why);

  replies.push({ status: 529, json: {} }, completion(good));
  assert.ok((await ask(request)).parsed, 'an overloaded server is asked again');

  const before = requests.length;
  replies.push({ status: 401, json: { error: 'bad key' } });
  await assert.rejects(ask({ ...request, apiKey: 'secret' }), (e) => /HTTP 401.*bad key/.test(e.message) && !e.message.includes('secret'));
  assert.equal(requests.length, before + 1, 'a wrong key is not retried');
} finally {
  server.close();
}

const [system, user] = messages({ case_type: 'day', planned_workout: null });
assert.match(user.content, /Zaplanowany trening: brak/, 'the model is told that nothing is planned');
assert.doesNotMatch(system.content, /Zaplanowane interwały/, 'the example does not suggest a plan');
const hexKey = '8f3c1a9e0b7d4c62a5e1f09d3b6c7a48';
const cipher = createCipheriv('aes-128-gcm', Buffer.from(hexKey, 'hex'), Buffer.alloc(12, 1));
const sealed = Buffer.concat([Buffer.alloc(12, 1), cipher.update('key-1'), cipher.final(), cipher.getAuthTag()]).toString('base64');
assert.equal(decrypt(sealed, hexKey), 'key-1', 'reads a key saved by the backend');
console.log('client ok');
