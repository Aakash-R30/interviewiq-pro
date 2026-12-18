import { describe, expect, it } from 'vitest';
import {
  analyzeSpeechText,
  computeBaselineQuestionScore,
  computeCostPerCredit,
  computeCostPerSession,
  computeFinalScore,
  computeWeightedQuestionScore,
  DEFAULT_PRICING_PLANS,
  getReadinessBand,
  isAnswerTimedOut,
} from './index.js';

describe('shared scoring and pricing utilities', () => {
  it('computes baseline question score as rounded mean of C1, C2, C3', () => {
    expect(computeBaselineQuestionScore(8, 8, 8)).toBe(8);
    expect(computeBaselineQuestionScore(7, 8, 9)).toBe(8);
    expect(computeBaselineQuestionScore(7, 7, 8)).toBe(7);
    expect(computeBaselineQuestionScore(7, 8, 8)).toBe(8);
    expect(computeBaselineQuestionScore(-5, 15, 9)).toBe(6);
  });

  it('computes weighted mode scores and final session scores accurately', () => {
    const weightedTech = computeWeightedQuestionScore('technical', {
      confidence: 8,
      communication: 8,
      correctness: 9,
      relevance: 8,
      structure: 7,
      depth: 9,
      conciseness: 7,
    });
    expect(weightedTech).toBeGreaterThan(8);
    expect(computeFinalScore([8, 7, 9, 6, 8])).toBe(7.6);
    expect(computeFinalScore([])).toBe(0);
  });

  it('maps final scores to exact baseline readiness bands', () => {
    expect(getReadinessBand(8.0)).toBe('Ready');
    expect(getReadinessBand(9.5)).toBe('Ready');
    expect(getReadinessBand(7.9)).toBe('Needs Minor Improvement');
    expect(getReadinessBand(5.0)).toBe('Needs Minor Improvement');
    expect(getReadinessBand(4.9)).toBe('Significant Improvement Required');
    expect(getReadinessBand(0)).toBe('Significant Improvement Required');
  });

  it('enforces strict time-limit guardrail', () => {
    expect(isAnswerTimedOut(60, 60)).toBe(false);
    expect(isAnswerTimedOut(61, 60)).toBe(true);
    expect(isAnswerTimedOut(62, 60, 3)).toBe(false);
    expect(isAnswerTimedOut(-1, 60)).toBe(true);
  });

  it('ensures pricing packs have strictly decreasing per-credit cost', () => {
    const starter = DEFAULT_PRICING_PLANS.find((p) => p.id === 'starter')!;
    const pro = DEFAULT_PRICING_PLANS.find((p) => p.id === 'pro')!;
    const max = DEFAULT_PRICING_PLANS.find((p) => p.id === 'max')!;

    const starterPerCredit = computeCostPerCredit(starter.amountInr, starter.credits);
    const proPerCredit = computeCostPerCredit(pro.amountInr, pro.credits);
    const maxPerCredit = computeCostPerCredit(max.amountInr, max.credits);

    expect(proPerCredit).toBeLessThan(starterPerCredit);
    expect(maxPerCredit).toBeLessThan(proPerCredit);
    expect(computeCostPerSession(pro.amountInr, pro.credits, 50)).toBe(31.25);
  });

  it('analyzes speech metrics for WPM and filler words', () => {
    const metrics = analyzeSpeechText(
      'Um I basically built a distributed cache, like using Redis and uh Node.js',
      30,
      2,
    );
    expect(metrics.wordCount).toBe(13);
    expect(metrics.wpm).toBe(26);
    expect(metrics.fillerCount).toBe(4);
    expect(metrics.pauseCount).toBe(2);
  });
});
