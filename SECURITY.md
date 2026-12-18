# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **InterviewIQ Pro**, please do **not** open a public issue with exploit details. Instead, report it privately via GitHub Security Advisories or email `security@interviewiq-pro.example` with reproduction steps. We will acknowledge receipt within 48 hours.

## Security Controls Implemented

- **Session Security**: 7-day HTTP-only (`httpOnly: true`), `Secure` (production), `SameSite=None` (cross-origin production) cookies paired with rotating 14-day refresh tokens (`RefreshToken` family reuse detection).
- **Cross-Origin CSRF Defense**: Server-issued HMAC-bound `X-CSRF-Token` paired with an HTTP-only `iq_csrf_secret` cookie + `Origin`/`Referer` allow-list checks on mutating requests.
- **Identity Verification**: Server-side Firebase ID token verification via `firebase-admin` (never trusting client-submitted email/role fields). Demo login is hard-disabled in production unless `ALLOW_DEMO_LOGIN=true` is explicitly configured.
- **Payment Integrity**: Server-authoritative plan lookup, `crypto.timingSafeEqual` HMAC-SHA256 verification on `/api/payment/verify` and `/api/payment/webhook`, atomic `$inc` inside conditional `status: { $ne: 'paid' }` locks, and unique `(userId, reason, refId)` ledger constraints.
- **Upload & Injection Safety**: 5 MB upload cap, magic-byte inspection (`%PDF-` / PK ZIP), immediate temp-file unlink in `finally`, recursive NoSQL operator (`$`, `.`) stripping, Helmet CSP, and strict Zod request/response validation.
- **AI Prompt-Injection & Bias Defenses**: Untrusted candidate inputs are isolated inside `<UNTRUSTED_*_DATA>` delimiters; evaluator prompts enforce demographic neutrality and output-schema validation with repair retries.
- **Privacy**: Client-side camera previews stay strictly local via WebRTC (`getUserMedia`); public shared scorecards omit `resumeText`, `jobDescription`, and coach chat logs; GDPR JSON export and permanent account deletion are available in Settings.
