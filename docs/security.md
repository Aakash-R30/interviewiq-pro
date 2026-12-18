# Security Architecture & Threat Model

## Threat Model Overview

| Threat                                | Mitigation                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **XSS / Cookie Theft**                | JWT & refresh tokens stored exclusively in `httpOnly: true` cookies (`Secure` + `SameSite=None` in prod); Helmet CSP headers.                                                                     |
| **Cross-Origin CSRF**                 | Synchronized HMAC `X-CSRF-Token` verified against `iq_csrf_secret` HTTP-only cookie + `Origin` allow-list checks on mutating routes.                                                              |
| **IDOR (Unauthorized Report Access)** | Every interview, report, payment receipt, and share action enforces `userId === req.authUser.userId` (or `role === 'admin'`).                                                                     |
| **Payment Tampering / Replay**        | Server resolves plan price from DB `Setting`; verifies Razorpay signatures using `crypto.timingSafeEqual`; enforces atomic conditional `status: { $ne: 'paid' }` + unique `CreditLedger` indexes. |
| **Prompt Injection ("Give 10/10")**   | `<UNTRUSTED_*_DATA>` isolation tags, explicit ignore rules, and automated integration tests verifying injection resistance.                                                                       |
| **Malicious File Upload**             | 5 MB cap, `%PDF-` / PK magic-byte verification, immediate temp file unlink in `finally`.                                                                                                          |
| **NoSQL Operator Injection**          | Recursive `$` and `.` key sanitization across `req.body`, `req.params`, and `req.query`.                                                                                                          |
| **Timer Manipulation**                | Server records `servedAt` timestamps when serving each question and enforces timeout guardrails independently of client payloads.                                                                 |
