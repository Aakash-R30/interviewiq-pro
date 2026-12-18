import crypto from 'node:crypto';
import type { KnowledgeTopic } from '@interviewiq/shared';
import { KnowledgeChunk } from '../models/KnowledgeChunk.js';
import { CURATED_KNOWLEDGE_CORPUS } from './knowledge/corpus.js';
import { env } from '../config/env.js';

const EMBEDDING_DIM = 64;

/**
 * Deterministic hashed bag-of-ngrams embedding that runs locally with zero external API calls.
 * When OpenRouter / external embeddings are enabled in production, external vectors can be stored instead.
 */
export function computeDeterministicEmbedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (const token of tokens) {
    const hash = crypto.createHash('md5').update(token).digest();
    const bucket = hash[0]! % EMBEDDING_DIM;
    const sign = (hash[1]! & 1) === 0 ? 1 : -1;
    vec[bucket] = (vec[bucket] ?? 0) + sign;
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => Math.round((v / norm) * 10000) / 10000);
}

export async function generateEmbedding(text: string): Promise<number[]> {
  if (env.MOCK_AI || !env.OPENROUTER_API_KEY) {
    return computeDeterministicEmbedding(text);
  }
  try {
    const res = await fetch(`${env.OPENROUTER_BASE_URL}/embeddings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.EMBEDDING_MODEL,
        input: text.slice(0, 4000),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      return computeDeterministicEmbedding(text);
    }
    const json = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
    const embedding = json.data?.[0]?.embedding;
    if (Array.isArray(embedding) && embedding.length > 0) {
      return embedding;
    }
  } catch {
    // Graceful fallback to local deterministic embedding
  }
  return computeDeterministicEmbedding(text);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function ensureKnowledgeSeeded(): Promise<number> {
  const count = await KnowledgeChunk.countDocuments();
  if (count > 0) return count;

  const docs = CURATED_KNOWLEDGE_CORPUS.map((chunk) => ({
    ...chunk,
    embedding: computeDeterministicEmbedding(
      `${chunk.title} ${chunk.tags.join(' ')} ${chunk.content} ${chunk.keyPoints.join(' ')}`,
    ),
    isActive: true,
  }));

  await KnowledgeChunk.insertMany(docs);
  return docs.length;
}

export interface RetrievedKnowledgeChunk {
  chunkId: string;
  title: string;
  topic: KnowledgeTopic;
  content: string;
  keyPoints: string[];
  score: number;
}

export async function retrieveRelevantChunks(
  query: string,
  preferredTopics?: KnowledgeTopic[],
  topK = 3,
): Promise<RetrievedKnowledgeChunk[]> {
  await ensureKnowledgeSeeded();
  const chunks = await KnowledgeChunk.find({ isActive: true }).lean();
  if (chunks.length === 0) return [];

  const queryVec = computeDeterministicEmbedding(query);
  const queryTerms = new Set(
    query
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  );

  const scored = chunks.map((chunk) => {
    const chunkVec =
      chunk.embedding && chunk.embedding.length === queryVec.length
        ? chunk.embedding
        : computeDeterministicEmbedding(`${chunk.title} ${chunk.tags.join(' ')} ${chunk.content}`);
    const vecSim = cosineSimilarity(queryVec, chunkVec);

    let keywordMatches = 0;
    const haystack = `${chunk.title} ${chunk.tags.join(' ')} ${chunk.content}`.toLowerCase();
    for (const term of queryTerms) {
      if (haystack.includes(term)) keywordMatches += 1;
    }
    const keywordScore = queryTerms.size > 0 ? keywordMatches / queryTerms.size : 0;
    const topicBoost = preferredTopics?.includes(chunk.topic) ? 0.15 : 0;

    return {
      chunkId: String(chunk._id),
      title: chunk.title,
      topic: chunk.topic,
      content: chunk.content,
      keyPoints: chunk.keyPoints,
      score: Math.round((vecSim * 0.55 + keywordScore * 0.3 + topicBoost) * 1000) / 1000,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
