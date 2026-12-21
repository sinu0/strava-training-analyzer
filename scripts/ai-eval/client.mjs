// One client for every provider with an OpenAI-compatible API (Ollama, Claude, Mistral, OpenAI …):
// changing the provider means another base URL, key and model name, never other code.
import { setTimeout as sleep } from 'node:timers/promises';
import { SCHEMA } from './prompt.mjs';

const ATTEMPTS = 3;

function parseAnswer(raw) {
  try {
    const answer = JSON.parse(raw);
    const valid = typeof answer.summary === 'string' && Array.isArray(answer.points) && answer.points.every((p) => typeof p === 'string');
    return valid ? answer : null;
  } catch {
    return null;
  }
}

async function post({ baseUrl, apiKey, model, messages, retryDelayMs }) {
  const body = {
    model,
    messages,
    max_tokens: 8000, // thinking counts too
    response_format: { type: 'json_schema', json_schema: { name: 'comment', strict: true, schema: SCHEMA } },
    // hosted models may reject sampling settings; local ones need them for repeatable runs
    ...(apiKey ? {} : { temperature: 0.2, seed: 42 }),
  };
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiKey && { Authorization: `Bearer ${apiKey}` }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(600_000),
    });
    if (res.ok) return res.json();
    const error = `${model}: HTTP ${res.status}: ${await res.text()}`;
    // a failed call says nothing about the model, so it stops the run instead of counting as a bad answer
    if (attempt === ATTEMPTS || (res.status !== 429 && res.status < 500)) throw new Error(error);
    await sleep(retryDelayMs * attempt);
  }
}

/** Asks the model for one comment; `parsed` is null when the answer is cut short or breaks the schema. */
export async function ask({ retryDelayMs = 5000, ...request }) {
  const started = performance.now();
  const { choices, usage } = await post({ ...request, retryDelayMs });
  const raw = choices[0].message.content ?? '';
  return {
    raw,
    parsed: choices[0].finish_reason === 'stop' ? parseAnswer(raw) : null,
    latencyMs: Math.round(performance.now() - started),
    tokens: { input: usage?.prompt_tokens ?? 0, output: usage?.completion_tokens ?? 0 },
  };
}
