import type { z } from 'zod';
import mongoose from 'mongoose';
import { PROMPT_VERSION } from '@interviewiq/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { LlmUsageLog } from '../models/LlmUsageLog.js';

export type LlmTask =
  | 'resume_parse'
  | 'ats_score'
  | 'jd_match'
  | 'generate_questions'
  | 'follow_up'
  | 'evaluate'
  | 'coach_chat'
  | 'rewrite'
  | 'study_plan';

export interface JsonCallOptions<T extends z.ZodTypeAny> {
  task: LlmTask;
  systemPrompt: string;
  userPrompt: string;
  schema: T;
  model?: string;
  userId?: string;
  interviewId?: string;
  temperature?: number;
  mockPayload?: () => z.infer<T>;
}

export interface StreamCallOptions {
  task: LlmTask;
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  userId?: string;
  interviewId?: string;
  onToken: (token: string) => void;
  mockReply?: () => string;
}

/**
 * Strips markdown ```json fences and extracts the outermost JSON object if needed.
 * Fixes the baseline defect where raw `JSON.parse` failed on fenced LLM responses.
 */
export function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const unfenced = fenceMatch ? fenceMatch[1]!.trim() : trimmed;
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return unfenced.slice(firstBrace, lastBrace + 1);
  }
  return unfenced;
}

async function recordUsage(params: {
  task: LlmTask;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  success: boolean;
  userId?: string;
  interviewId?: string;
}) {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const totalTokens = params.promptTokens + params.completionTokens;
    // Approximate OpenRouter gpt-4o-mini blended cost ($0.15/M input + $0.60/M output)
    const estimatedCostUsd =
      params.provider === 'mock'
        ? 0
        : Math.round(
            ((params.promptTokens * 0.15 + params.completionTokens * 0.6) / 1_000_000) * 1000000,
          ) / 1000000;

    await LlmUsageLog.create({
      userId: params.userId,
      interviewId: params.interviewId,
      task: params.task,
      provider: params.provider,
      model: params.model,
      promptVersion: PROMPT_VERSION,
      promptTokens: params.promptTokens,
      completionTokens: params.completionTokens,
      totalTokens,
      estimatedCostUsd,
      latencyMs: params.latencyMs,
      success: params.success,
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to record LLM usage telemetry');
  }
}

async function callOpenRouterRaw(params: {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  jsonMode: boolean;
}): Promise<{ content: string; promptTokens: number; completionTokens: number }> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': env.APP_URL,
          'X-Title': 'InterviewIQ Pro',
        },
        body: JSON.stringify({
          model: params.model,
          temperature: params.temperature,
          ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`OpenRouter HTTP ${response.status}: ${text.slice(0, 300)}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('OpenRouter returned empty completion');
      }

      return {
        content,
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('OpenRouter call failed');
}

export class LlmService {
  async generateJson<T extends z.ZodTypeAny>(opts: JsonCallOptions<T>): Promise<z.infer<T>> {
    const start = Date.now();
    const model = opts.model ?? env.LLM_MODEL_DEFAULT;

    if (env.MOCK_AI || !env.OPENROUTER_API_KEY) {
      if (!opts.mockPayload) {
        throw new Error(`No mock payload defined for task ${opts.task}`);
      }
      const payload = opts.schema.parse(opts.mockPayload());
      await recordUsage({
        task: opts.task,
        provider: 'mock',
        model: 'mock-deterministic-v1',
        promptTokens: Math.ceil(opts.userPrompt.length / 4),
        completionTokens: Math.ceil(JSON.stringify(payload).length / 4),
        latencyMs: Date.now() - start,
        success: true,
        userId: opts.userId,
        interviewId: opts.interviewId,
      });
      return payload;
    }

    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;

    try {
      const first = await callOpenRouterRaw({
        model,
        systemPrompt: opts.systemPrompt,
        userPrompt: opts.userPrompt,
        temperature: opts.temperature ?? 0.3,
        jsonMode: true,
      });
      totalPromptTokens += first.promptTokens;
      totalCompletionTokens += first.completionTokens;

      const parsedFirst = this.tryParseAndValidate(first.content, opts.schema);
      if (parsedFirst.ok) {
        await recordUsage({
          task: opts.task,
          provider: 'openrouter',
          model,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          latencyMs: Date.now() - start,
          success: true,
          userId: opts.userId,
          interviewId: opts.interviewId,
        });
        return parsedFirst.data;
      }

      // Repair retry once with exact schema error feedback
      const repairPrompt = `Your previous JSON failed schema validation with error:\n${parsedFirst.errorMessage}\n\nPrevious output:\n${first.content.slice(0, 4000)}\n\nReturn ONLY corrected strictly valid JSON matching the schema.`;
      const repaired = await callOpenRouterRaw({
        model,
        systemPrompt: opts.systemPrompt,
        userPrompt: repairPrompt,
        temperature: 0.1,
        jsonMode: true,
      });
      totalPromptTokens += repaired.promptTokens;
      totalCompletionTokens += repaired.completionTokens;

      const parsedSecond = this.tryParseAndValidate(repaired.content, opts.schema);
      if (parsedSecond.ok) {
        await recordUsage({
          task: opts.task,
          provider: 'openrouter',
          model,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          latencyMs: Date.now() - start,
          success: true,
          userId: opts.userId,
          interviewId: opts.interviewId,
        });
        return parsedSecond.data;
      }

      throw new Error(`LLM output validation failed after repair: ${parsedSecond.errorMessage}`);
    } catch (err) {
      await recordUsage({
        task: opts.task,
        provider: 'openrouter',
        model,
        promptTokens: totalPromptTokens,
        completionTokens: totalCompletionTokens,
        latencyMs: Date.now() - start,
        success: false,
        userId: opts.userId,
        interviewId: opts.interviewId,
      });
      throw err;
    }
  }

  async streamText(opts: StreamCallOptions): Promise<string> {
    const start = Date.now();
    const model = opts.model ?? env.LLM_MODEL_DEFAULT;

    if (env.MOCK_AI || !env.OPENROUTER_API_KEY) {
      const full = opts.mockReply
        ? opts.mockReply()
        : 'Focus on clear examples and structured reasoning.';
      const chunks = full.split(' ');
      for (let i = 0; i < chunks.length; i += 1) {
        const piece = (i === 0 ? '' : ' ') + chunks[i];
        opts.onToken(piece);
      }
      await recordUsage({
        task: opts.task,
        provider: 'mock',
        model: 'mock-deterministic-v1',
        promptTokens: Math.ceil(opts.userPrompt.length / 4),
        completionTokens: Math.ceil(full.length / 4),
        latencyMs: Date.now() - start,
        success: true,
        userId: opts.userId,
        interviewId: opts.interviewId,
      });
      return full;
    }

    try {
      const response = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': env.APP_URL,
          'X-Title': 'InterviewIQ Pro',
        },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: 0.4,
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Streaming failed with status ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const token = parsed.choices?.[0]?.delta?.content;
            if (token) {
              fullText += token;
              opts.onToken(token);
            }
          } catch {
            // Skip malformed SSE frame
          }
        }
      }

      await recordUsage({
        task: opts.task,
        provider: 'openrouter',
        model,
        promptTokens: Math.ceil(opts.userPrompt.length / 4),
        completionTokens: Math.ceil(fullText.length / 4),
        latencyMs: Date.now() - start,
        success: true,
        userId: opts.userId,
        interviewId: opts.interviewId,
      });
      return fullText;
    } catch (err) {
      await recordUsage({
        task: opts.task,
        provider: 'openrouter',
        model,
        promptTokens: 0,
        completionTokens: 0,
        latencyMs: Date.now() - start,
        success: false,
        userId: opts.userId,
        interviewId: opts.interviewId,
      });
      throw err;
    }
  }

  private tryParseAndValidate<T extends z.ZodTypeAny>(
    raw: string,
    schema: T,
  ): { ok: true; data: z.infer<T> } | { ok: false; errorMessage: string } {
    try {
      const cleaned = stripJsonFences(raw);
      const parsed = JSON.parse(cleaned) as unknown;
      const result = schema.safeParse(parsed);
      if (result.success) {
        return { ok: true, data: result.data };
      }
      return { ok: false, errorMessage: JSON.stringify(result.error.flatten()) };
    } catch (err) {
      return {
        ok: false,
        errorMessage: err instanceof Error ? err.message : 'Invalid JSON',
      };
    }
  }
}

export const llmService = new LlmService();
