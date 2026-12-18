# API Reference

Live interactive OpenAPI documentation is served at `/api/docs` (JSON spec at `/api/docs.json`).

## Baseline Parity Endpoints (11 + Webhook)

| Method | Path                                | Auth     | Description                                                                                           |
| ------ | ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| `POST` | `/api/auth/google`                  | Public   | Verify Firebase ID token (or demo token), upsert user (100 credits), issue 7-day HTTP-only JWT + CSRF |
| `GET`  | `/api/auth/logout`                  | Public   | Revoke refresh token and clear session cookies                                                        |
| `GET`  | `/api/user/current-user`            | `isAuth` | Fetch current user profile, notifications, and fresh CSRF token                                       |
| `POST` | `/api/interview/resume`             | `isAuth` | Parse PDF/DOCX (≤ 5 MB) with OCR fallback, delete temp file immediately, structure JSON + ATS score   |
| `POST` | `/api/interview/generate-questions` | `isAuth` | Deduct credits atomically, generate personalized questions (auto-refunds on LLM failure)              |
| `POST` | `/api/interview/submit-answer`      | `isAuth` | Server-timed answer check, empty/timeout guardrail (score 0), RAG-grounded eval + optional follow-up  |
| `POST` | `/api/interview/finish`             | `isAuth` | Finalize mean & weighted scores, readiness band, streaks, and badges                                  |
| `GET`  | `/api/interview/get-interview`      | `isAuth` | List user interview history                                                                           |
| `GET`  | `/api/interview/report/:id`         | `isAuth` | Retrieve single interview scorecard (strict ownership / admin check)                                  |
| `POST` | `/api/payment/order`                | `isAuth` | Create Razorpay order using server-authoritative plan pricing + optional promo code                   |
| `POST` | `/api/payment/verify`               | `isAuth` | Verify HMAC-SHA256 signature (`timingSafeEqual`) and credit idempotently                              |

## Advanced `/api/v1` Endpoints

- **Auth**: `GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/demo`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout-all`
- **User & Analytics**: `PATCH /api/v1/user/profile`, `GET /api/v1/user/export`, `DELETE /api/v1/user/account`, `GET /api/v1/user/dashboard`, `GET /api/v1/user/ledger`, `GET /api/v1/user/badges`, `POST /api/v1/user/notifications/read`, `POST /api/v1/user/referral/apply`, `GET /api/v1/leaderboard`
- **Resume & Study Plan**: `POST /api/v1/resume/ats-score`, `POST /api/v1/resume/jd-match`, `POST /api/v1/study-plan`
- **Interview & Coach**: `GET /api/v1/interview/:id`, `POST /api/v1/interview/:id/pause`, `POST /api/v1/interview/:id/resume`, `POST /api/v1/interview/:id/coach-chat` (SSE), `POST /api/v1/interview/:id/rewrite`, `POST /api/v1/interview/:id/share`, `DELETE /api/v1/interview/:id/share/:token`, `GET /api/v1/public/report/:token`
- **Coding & Speech**: `POST /api/v1/code/run`, `POST /api/v1/code/submit`, `POST /api/v1/speech/transcribe`
- **Billing**: `GET /api/v1/plans`, `POST /api/v1/payment/webhook`, `GET /api/v1/payment/history`, `GET /api/v1/payment/receipt/:paymentId`, `POST /api/v1/promo/redeem`
- **Admin (`requireAdmin`)**: `/api/v1/admin/overview`, `/users`, `/users/:id/credits`, `/users/:id/role`, `/payments`, `/payments/:id/refund-mark`, `/settings`, `/knowledge`, `/knowledge/reembed`, `/promos`, `/audit-logs`, `/llm-usage`
