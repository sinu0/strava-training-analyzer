# AI eval (stage 8.1)

Offline check of local LLMs for two narrow texts: the **day explanation** (why this morning's form is what it is) and the **ride comment** (what a finished ride shows). It prototypes the 8.2 pipeline: facts builder (`facts.mjs`) → prompt (`prompt.mjs`) → JSON schema → number validator (`validator.mjs`).

## Run

Needs the backend on :8080 (read-only GETs) and the project's Ollama on :11435:

```bash
docker compose --profile ai up -d ollama   # only that service
node scripts/ai-eval/run.mjs --models qwen2.5:7b,llama3.1:8b
node scripts/ai-eval/run.mjs --models qwen2.5:7b --cases ai-eval-out/cases.json   # rerun the same cases
node scripts/ai-eval/validator.test.mjs    # validator self-check
```

The first run picks 10 days and 10 rides from the last 6 months of data (fresh, fatigued, after a hard day, after a break, planned workout, intervals, long endurance, indoor, HR only, …) and saves them to `ai-eval-out/cases.json`. Models that are not installed are skipped; the script never pulls a model.

Output per run in `ai-eval-out/<timestamp>/`: `answers.jsonl` (facts, raw and parsed answer, validator flags, latency) and `grading.md`.

**`ai-eval-out/` holds private training data. It is git-ignored; never commit it.**

## Grade

Open `grading.md` (header "Prompt v2"). For each case read the facts table, then each model's answer and its unsupported numbers, and tick one box in the `ocena:` line (`dobra` = good, `akceptowalna` = acceptable, `zła` = bad); add notes under `uwagi:`. Bad means wrong, invented or useless; a flagged number that is in fact correct does not make an answer bad.

Keep the AI feature only if **at least 80 % of the answers** of the chosen model are good or acceptable (16 of 20).

## Validator

Every number in the answer must come from the facts: rounding to the precision shown, fraction ↔ percent, minutes ↔ hours (`1,5 h`, `1:30 h`), rounding to tens and date parts are accepted. The sign is not checked. It also flags leaked key names (snake_case, lowercase `tsb`…), non-Latin letters, and text that contradicts the TSB label in the facts (e.g. "świeży" while the label is `zmęczenie`). The facts carry pre-computed Polish judgements (`ocena_*`, `oceny`; thresholds are constants at the top of `facts.mjs`) and the prompt shows them with Polish labels. `grading.md` reports per model the share of answers with a flag and of flagged numbers.
