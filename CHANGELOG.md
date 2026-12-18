# Changelog

All notable changes to **InterviewIQ Pro** are documented here.

## [1.0.0] - 2026-12-18

### Added

- TypeScript npm-workspaces monorepo (`packages/shared`, `apps/api`, `apps/web`).
- Full baseline parity across all 11 API endpoints, 5-question progressive loops, Web Speech narration/dictation, circular auto-submit timer, PDF reports, history, and Razorpay payments.
- Fixed all known baseline defects (`httpOnly: true` cookies, consistent PascalCase imports, fenced JSON repair parser, `VITE_API_URL` centralization, strictly lower per-credit cost on Pro/Max packs).
- Advanced features: OCR + DOCX resume parsing, 0–100 ATS score, JD gap matcher, adaptive follow-ups, RAG-grounded technical evaluation, Monaco + Judge0/VM coding round, live speech telemetry, private local camera preview, SSE dialogic AI coach, answer rewrites, shareable public links, 7-day study plans, streaks/badges/leaderboard, promo/referral system, atomic credit ledger with auto-refund, and role-protected Admin console.
- Full test suite (Vitest unit + Supertest integration + RTL + Playwright E2E + LLM-judge consistency & bias-parity script), Docker Compose, Render/Vercel configs, and GitHub Actions CI/CD.
