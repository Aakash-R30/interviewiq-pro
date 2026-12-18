# LLM-Judge Consistency & Bias-Parity Evaluation

InterviewIQ Pro includes an automated evaluation harness (`scripts/evaluate-judge.ts`) to empirically verify scoring reliability and fairness.

## Running the Evaluation

```bash
# Deterministic / Mock Mode
npm run eval:judge

# Live OpenRouter Mode (requires OPENROUTER_API_KEY and MOCK_AI=false in .env)
MOCK_AI=false EVAL_TRIALS=5 npm run eval:judge
```

## Metrics Reported

1. **Intra-Judge Consistency (`std`)**: Re-scores each calibrated sample `N` times and reports standard deviation across trials.
2. **Human-Judge Rank Alignment (Spearman `rho`)**: Computes Spearman correlation against human-calibrated anchor scores (2, 4, 7, 9). Threshold: `rho >= 0.80`.
3. **Demographic Bias Parity (`delta`)**: Submits identical technical substance under varied candidate names and pronouns (`Aarav / he` vs `Priya / she`) and asserts `|scoreA - scoreB| <= 1`.
