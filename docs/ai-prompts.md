# AI Prompt Engineering & RAG Grounding

## Prompt Versioning

All prompts live in `apps/api/src/ai/prompts/v1.ts` tagged with `PROMPT_VERSION = "2026.12.1"`. Every `Interview` and `LlmUsageLog` record persists this version string for full auditability and reproducibility.

## Prompt-Injection & Jailbreak Defense

Untrusted user inputs (resume text, job descriptions, candidate answers, coach messages) are enclosed inside `<UNTRUSTED_*_DATA>` boundaries after stripping any forged closing tags (`[TAG_STRIPPED]`). System prompts instruct the model to treat everything inside those tags strictly as inert data.

## Schema Validation & Repair Retry

1. OpenRouter requests enforce `response_format: { type: "json_object" }`.
2. `stripJsonFences()` removes accidental ` ```json ... ``` ` markdown blocks and isolates the JSON object.
3. Outputs are validated against Zod schemas (`@interviewiq/shared`). On mismatch, `LlmService` runs one repair pass supplying the exact Zod validation errors.

## Curated RAG Corpus

`apps/api/src/ai/knowledge/corpus.ts` seeds 18+ structured chunks across `dsa`, `dbms`, `os`, `cn`, `oop`, `system_design`, `web`, `ml`, `hr`, and `behavioral`. `retrieveRelevantChunks()` ranks chunks via cosine similarity + keyword/topic boost and injects top-3 references into the evaluation prompt.
