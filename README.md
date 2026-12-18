<div align="center">

<img src="apps/web/public/favicon.svg" alt="InterviewIQ Pro Logo" width="76" height="76" />

# InterviewIQ Pro

**AI-Driven Career Development & Personalized Interview Training SaaS**

[![CI](https://github.com/Aakash-R30/interviewiq-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/Aakash-R30/interviewiq-pro/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Aakash-R30/interviewiq-pro/actions/workflows/codeql.yml/badge.svg)](https://github.com/Aakash-R30/interviewiq-pro/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)

[Repository](https://github.com/Aakash-R30/interviewiq-pro) • [Architecture](docs/architecture.md) • [API Docs](docs/api.md) • [Security](SECURITY.md) • [Deployment](docs/deployment.md)

> **Live Deployment Status:** Ready to deploy via `render.yaml` + `apps/web/vercel.json`. Currently running in verified **Demo/Mock Mode** locally until production service keys (`MONGODB_URI`, Render/Vercel hooks, and optional OpenRouter/Firebase/Razorpay keys) are supplied. See [Demo-to-Live Configuration](#demo-vs-live-mode).

</div>

---

## Highlights & Capabilities

InterviewIQ Pro builds upon and significantly surpasses the InterviewIQ baseline across every layer:

- **6 Interview Modes**: Technical, HR, Behavioral (STAR), System Design, **DSA/Coding Round** (Monaco Editor + Judge0/VM sandbox), and Mixed Full-Loop.
- **Resume Intelligence & JD Matching**: PDF (`pdfjs-dist` + `tesseract.js` OCR fallback for scanned PDFs) and DOCX (`mammoth`) parsing with magic-byte checks, immediate temp-file cleanup, **0–100 ATS Compatibility Score**, and **Resume–Job Description Gap Analysis**.
- **RAG-Grounded Evaluation & Adaptive Follow-Ups**: Retrieves top-k domain knowledge chunks (`dsa`, `dbms`, `os`, `cn`, `oop`, `system_design`, `web`, `ml`, `hr`, `behavioral`) to ground technical correctness, detect missed key points, and ask up to 2 free adaptive follow-ups with cross-question memory.
- **Voice, Live Speech Telemetry & Private Camera Check**: Synchronized AI interviewer avatar with Web Speech TTS narration, live subtitles, continuous STT dictation (with Whisper transcription proxy fallback), live WPM/filler-word tracking, circular auto-submit timer, and strictly local WebRTC posture/lighting preview.
- **Dialogic AI Coach & Scorecards**: 7-dimension rubric radar chart, question trajectory area chart, topic heat map, one-click STAR answer rewrites, **SSE-streaming AI Coach drawer**, revocable public read-only share links (resume omitted), and **one-click PDF scorecard downloads**.
- **Atomic Credit Ledger & Razorpay Billing**: 100 free signup credits, volume-discounted Starter (₹100 / 150 cr), Pro (₹500 / 800 cr), and Max (₹1000 / 1800 cr) packs, automatic credit refunds on LLM failure, `timingSafeEqual` HMAC-SHA256 verification, verified Razorpay webhooks, promo codes, referrals, and PDF invoice receipts.
- **Role-Protected Admin Console**: DAU/revenue/LLM-cost analytics, user credit adjustments with audit logs, dynamic pricing/feature-flag editor, promo generator, and live RAG knowledge-base manager.

---

## Screenshots

| Landing Page                                     | Candidate Dashboard                             |
| ------------------------------------------------ | ----------------------------------------------- |
| ![Landing Page](docs/screenshots/01-landing.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Resume ATS & JD Studio                                  | Timed Interview Room                                      |
| ------------------------------------------------------- | --------------------------------------------------------- |
| ![Resume Studio](docs/screenshots/03-resume-studio.png) | ![Interview Room](docs/screenshots/04-interview-room.png) |

| Performance Report & Charts                         | Coding Round (Monaco + Tests)                         |
| --------------------------------------------------- | ----------------------------------------------------- |
| ![Scorecard Report](docs/screenshots/05-report.png) | ![Coding Round](docs/screenshots/07-coding-round.png) |

| Atomic Billing & Credit Ledger                            | Admin Analytics Console                                 |
| --------------------------------------------------------- | ------------------------------------------------------- |
| ![Billing Ledger](docs/screenshots/06-billing-ledger.png) | ![Admin Console](docs/screenshots/08-admin-console.png) |

---

## Architecture

```mermaid
flowchart LR
    Web[React 19 + Vite + PWA<br/>apps/web] -->|HTTPS + HttpOnly Cookie + X-CSRF-Token| API[Express 5 + TS API<br/>apps/api]
    Shared[Zod Schemas & Scoring<br/>packages/shared] --> Web
    Shared --> API
    API -->|Mongoose| DB[(MongoDB / Atlas)]
    API -->|RAG + Prompts v2026.12.1| AI[OpenRouter / MockLLM]
    API -->|Code Sandbox| J0[Judge0 CE / Node VM]
    API -->|Orders & Webhooks| RZP[Razorpay]
    API -->|Token Verify| FB[Firebase Admin]
```

See [docs/architecture.md](docs/architecture.md) for the full 13-collection ER diagram and security architecture.

---

## Tech Stack

| Layer            | Technologies                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**     | React 19, TypeScript, Vite, React Router, Redux Toolkit, Tailwind CSS v4, Recharts, Monaco Editor, jsPDF + jspdf-autotable, Firebase Web SDK, PWA |
| **Backend**      | Node.js 22, Express 5, TypeScript, Mongoose 9, Zod 4, Helmet, CORS, Pino, Rate Limiter, Swagger UI (`/api/docs`)                                  |
| **AI & Parsing** | OpenRouter (`openai/gpt-4o-mini`), RAG Vector/Keyword Retrieval, `pdfjs-dist`, `tesseract.js` OCR, `mammoth`, Prompt-Injection & Bias Guardrails  |
| **Testing & QA** | Vitest 5, Supertest, `mongodb-memory-server`, React Testing Library, Playwright E2E, ESLint, Prettier, Husky, Commitlint                          |
| **DevOps**       | Docker (multi-stage), `docker-compose.yml`, GitHub Actions (`ci.yml`, `deploy.yml`, `codeql.yml`, `keepalive.yml`), Render, Vercel                |

---

## Quick Start

### Option A: Zero-Key Local Run (Without Docker)

```bash
git clone https://github.com/Aakash-R30/interviewiq-pro.git
cd interviewiq-pro
cp .env.example .env
npm install
npm run dev
```

- **Web App:** `http://localhost:5173`
- **API Server:** `http://localhost:8000`
- **Swagger UI:** `http://localhost:8000/api/docs`

> Defaults in `.env.example` use `USE_IN_MEMORY_DB=true` and `MOCK_*=true` so the entire platform runs immediately without external API keys or a local MongoDB daemon.

### Option B: One-Command Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Include `--profile judge0` to also spin up a local self-hosted Judge0 CE code execution stack:

```bash
docker compose --profile judge0 up --build
```

---

## Environment Variables

| Variable                                                                 | Required     | Default                                     | Purpose                                                   |
| ------------------------------------------------------------------------ | ------------ | ------------------------------------------- | --------------------------------------------------------- |
| `NODE_ENV`                                                               | Yes          | `development`                               | Runtime mode (`development`, `test`, `production`)        |
| `PORT`                                                                   | Yes          | `8000`                                      | API listen port                                           |
| `APP_URL`                                                                | Yes          | `http://localhost:5173`                     | Frontend URL for OpenRouter headers & redirects           |
| `CORS_ORIGINS`                                                           | Yes          | `http://localhost:5173`                     | Comma-separated CORS allow-list                           |
| `USE_IN_MEMORY_DB`                                                       | No           | `false` (`true` in `.env.example`)          | Ephemeral `mongodb-memory-server` for zero-setup dev/CI   |
| `MONGODB_URI`                                                            | Prod         | `mongodb://localhost:27017/interviewiq_pro` | MongoDB Atlas / local Mongo URI                           |
| `JWT_SECRET`                                                             | Yes          | —                                           | Signing secret for 7-day HTTP-only session cookies        |
| `JWT_REFRESH_SECRET`                                                     | Yes          | —                                           | Secret for rotating refresh token checks                  |
| `CSRF_SECRET`                                                            | Yes          | —                                           | HMAC key for cross-origin `X-CSRF-Token` validation       |
| `MOCK_AI` / `MOCK_PAYMENTS` / `MOCK_CODE_RUNNER` / `MOCK_AUTH`           | No           | `true`                                      | Toggle deterministic Demo Mode vs live external providers |
| `ALLOW_DEMO_LOGIN`                                                       | No           | `false`                                     | Explicitly enable demo sign-in in production demos        |
| `OPENROUTER_API_KEY`                                                     | Live AI      | `""`                                        | OpenRouter API key (`openai/gpt-4o-mini` default)         |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Live Auth    | `""`                                        | Server-side Firebase ID token verification                |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`    | Live Billing | `""`                                        | Razorpay checkout, HMAC verify, and webhooks              |
| `JUDGE0_API_URL` / `JUDGE0_API_KEY`                                      | Live Code    | `http://localhost:2358`                     | Judge0 CE sandbox endpoint                                |
| `RESEND_API_KEY` or `SMTP_*`                                             | Optional     | `""`                                        | Transactional invoice receipt emails                      |
| `STT_API_URL` / `STT_API_KEY`                                            | Optional     | `""`                                        | Whisper-compatible fallback for non-Chromium speech input |
| `SENTRY_DSN` / `VITE_SENTRY_DSN`                                         | Optional     | `""`                                        | Error tracking                                            |
| `VITE_API_URL`                                                           | Yes (Web)    | `http://localhost:8000`                     | Backend API base URL for Vite frontend                    |

---

## Scripts

| Script                  | Description                                                                    |
| ----------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`           | Build shared package and run API + Web concurrently with hot reload            |
| `npm run build`         | Build `@interviewiq/shared`, `@interviewiq/api`, and `@interviewiq/web`        |
| `npm run lint`          | Run ESLint across all packages                                                 |
| `npm run type-check`    | Strict TypeScript `--noEmit` across all workspaces                             |
| `npm test`              | Run shared, API, and Web Vitest suites                                         |
| `npm run test:coverage` | Run tests with V8 coverage enforcement (API ≥ 70%)                             |
| `npm run test:e2e`      | Run Playwright full-journey E2E suite                                          |
| `npm run seed`          | Seed admin, demo user, promo `LAUNCH50`, RAG corpus, badges, and sample report |
| `npm run eval:judge`    | Run LLM-judge intra-consistency and demographic bias-parity benchmark          |

---

## Demo vs Live Mode

Every external provider is abstracted cleanly behind environment flags:

1. **AI Evaluation & Question Gen**: Set `MOCK_AI=false` and supply `OPENROUTER_API_KEY`.
2. **Authentication**: Set `MOCK_AUTH=false`, `ALLOW_DEMO_LOGIN=false`, and supply Firebase Admin + `VITE_FIREBASE_*` keys.
3. **Payments**: Set `MOCK_PAYMENTS=false` and supply Razorpay test/live keys (`RAZORPAY_*` & `VITE_RAZORPAY_KEY_ID`).
4. **Coding Sandbox**: Set `MOCK_CODE_RUNNER=false` and supply `JUDGE0_API_URL` (or run `docker compose --profile judge0 up`).

---

## Documentation

- [Architecture & ER Diagram](docs/architecture.md)
- [API Reference](docs/api.md) (plus live Swagger at `/api/docs`)
- [AI Prompt Engineering & RAG](docs/ai-prompts.md)
- [LLM Judge Consistency & Bias Evaluation](docs/evaluation.md)
- [Security & Threat Model](docs/security.md)
- [Deployment Guide](docs/deployment.md)
- [Contributing](CONTRIBUTING.md) • [Code of Conduct](CODE_OF_CONDUCT.md) • [Changelog](CHANGELOG.md)

---

## License

Licensed under the [MIT License](LICENSE).
