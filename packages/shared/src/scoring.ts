import { READINESS_THRESHOLDS, type InterviewMode, type ReadinessBand } from './constants.js';

export interface RubricScores {
  confidence: number;
  communication: number;
  correctness: number;
  relevance?: number;
  structure?: number;
  depth?: number;
  conciseness?: number;
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(10, Math.round(val * 10) / 10));
}

/**
 * Exact baseline per-question score formula: S_i = round((C1 + C2 + C3) / 3)
 */
export function computeBaselineQuestionScore(
  confidence: number,
  communication: number,
  correctness: number,
): number {
  const avg = (clampScore(confidence) + clampScore(communication) + clampScore(correctness)) / 3;
  return Math.round(avg);
}

const MODE_WEIGHTS: Record<InterviewMode, Record<keyof RubricScores, number>> = {
  technical: {
    confidence: 0.12,
    communication: 0.18,
    correctness: 0.35,
    relevance: 0.1,
    structure: 0.08,
    depth: 0.12,
    conciseness: 0.05,
  },
  hr: {
    confidence: 0.2,
    communication: 0.25,
    correctness: 0.15,
    relevance: 0.15,
    structure: 0.1,
    depth: 0.05,
    conciseness: 0.1,
  },
  behavioral: {
    confidence: 0.15,
    communication: 0.2,
    correctness: 0.1,
    relevance: 0.15,
    structure: 0.25,
    depth: 0.08,
    conciseness: 0.07,
  },
  system_design: {
    confidence: 0.1,
    communication: 0.15,
    correctness: 0.28,
    relevance: 0.12,
    structure: 0.12,
    depth: 0.18,
    conciseness: 0.05,
  },
  coding: {
    confidence: 0.08,
    communication: 0.12,
    correctness: 0.45,
    relevance: 0.1,
    structure: 0.08,
    depth: 0.12,
    conciseness: 0.05,
  },
  mixed: {
    confidence: 0.14,
    communication: 0.18,
    correctness: 0.26,
    relevance: 0.12,
    structure: 0.12,
    depth: 0.11,
    conciseness: 0.07,
  },
};

export function computeWeightedQuestionScore(mode: InterviewMode, scores: RubricScores): number {
  const weights = MODE_WEIGHTS[mode];
  const entries: Array<[keyof RubricScores, number]> = [
    ['confidence', clampScore(scores.confidence)],
    ['communication', clampScore(scores.communication)],
    ['correctness', clampScore(scores.correctness)],
    ['relevance', clampScore(scores.relevance ?? scores.correctness)],
    ['structure', clampScore(scores.structure ?? scores.communication)],
    ['depth', clampScore(scores.depth ?? scores.correctness)],
    ['conciseness', clampScore(scores.conciseness ?? scores.communication)],
  ];
  const total = entries.reduce((acc, [key, value]) => acc + value * weights[key], 0);
  return Math.round(total * 10) / 10;
}

export function computeFinalScore(questionScores: number[]): number {
  if (questionScores.length === 0) return 0;
  const sum = questionScores.reduce((acc, s) => acc + (Number.isFinite(s) ? s : 0), 0);
  return Math.round((sum / questionScores.length) * 10) / 10;
}

export function getReadinessBand(finalScore: number): ReadinessBand {
  if (finalScore >= READINESS_THRESHOLDS.READY_MIN) return 'Ready';
  if (finalScore >= READINESS_THRESHOLDS.MINOR_MIN) return 'Needs Minor Improvement';
  return 'Significant Improvement Required';
}

export function isAnswerTimedOut(timeTaken: number, timeLimit: number, graceSeconds = 0): boolean {
  if (!Number.isFinite(timeTaken) || timeTaken < 0) return true;
  return timeTaken > timeLimit + graceSeconds;
}

export function computeCostPerCredit(amountInr: number, credits: number): number {
  if (credits <= 0) return 0;
  return Math.round((amountInr / credits) * 1000) / 1000;
}

export function computeCostPerSession(
  amountInr: number,
  credits: number,
  sessionCreditCost = 50,
): number {
  if (credits <= 0) return 0;
  return Math.round((amountInr / credits) * sessionCreditCost * 100) / 100;
}

const FILLER_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'um', regex: /\bum+\b/gi },
  { label: 'uh', regex: /\buh+\b/gi },
  { label: 'like', regex: /\blike\b/gi },
  { label: 'you know', regex: /\byou know\b/gi },
  { label: 'basically', regex: /\bbasically\b/gi },
  { label: 'actually', regex: /\bactually\b/gi },
  { label: 'kind of', regex: /\bkind of\b/gi },
  { label: 'sort of', regex: /\bsort of\b/gi },
];

export interface SpeechMetrics {
  wordCount: number;
  wpm: number;
  fillerCount: number;
  fillerWords: string[];
  pauseCount: number;
  durationSec: number;
}

export function analyzeSpeechText(
  transcript: string,
  durationSec: number,
  pauseCount = 0,
): SpeechMetrics {
  const cleaned = transcript.trim();
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const safeDuration = Math.max(1, Math.round(durationSec));
  const wpm = wordCount === 0 ? 0 : Math.round((wordCount / safeDuration) * 60);

  const fillerWords: string[] = [];
  let fillerCount = 0;

  for (const { label, regex } of FILLER_PATTERNS) {
    const matches = cleaned.match(regex);
    if (matches && matches.length > 0) {
      fillerCount += matches.length;
      fillerWords.push(`${label} (${matches.length})`);
    }
  }

  return {
    wordCount,
    wpm,
    fillerCount,
    fillerWords,
    pauseCount: Math.max(0, Math.round(pauseCount)),
    durationSec: Math.max(0, Math.round(durationSec)),
  };
}
