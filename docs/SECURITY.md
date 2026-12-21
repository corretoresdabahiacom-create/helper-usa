# Security notes (not a certification)
- Passwords: PBKDF2-SHA256 100k iterations, per-user salt; no plaintext. Lockout after 10 failures, D1-backed rate limits, generic responses (no account enumeration).
- Sessions: random token, only its hash stored; HttpOnly + SameSite=Strict cookie; password reset revokes all sessions.
- CSRF: `X-HC-CSRF` header required on mutations plus Origin check.
- Headers: CSP, X-Frame-Options, nosniff, referrer policy via middleware.
- Tenant isolation: `owner_id` on every table, composite foreign keys, owner-scoped queries, 404 for foreign IDs; covered by IDOR tests (`test/api.test.ts`).
- Admin: no access to business data; aggregates only, behind a 1-hour reason-required, audited grant.
- Helper portal: no accounts; hashed, revocable 30-day tokens; unknown/expired/revoked return identical 404.
- Money integrity: integer cents; DB triggers block overpayment; partial unique indexes block double-booking; idempotency keys + duplicate guard; payments are voided, not deleted.
- Messages: 24h expiry enforced server-side in every read query, content erased by cron.
- 2FA (TOTP, RFC 6238): secret encrypted at rest with AES-GCM (TOTP_ENC_KEY), ±1 step drift, replayed codes rejected, 8 one-time recovery codes stored hashed, wrong codes count toward lockout, enabling revokes other sessions, disabling needs password + code. No QR code (manual key entry or otpauth link).
- Turnstile (optional): server-verified on register, login and forgot-password; fails closed if configured and verification fails or errors.
- Static asset CSP (`web/public/_headers`): self-only scripts plus Cloudflare Turnstile, no framing, no inline scripts. `style-src` allows inline styles (React style attributes).
- Input limits: JSON bodies capped at 256 KB (413), uploads 5 MB.
- Dependencies: `npm audit --omit=dev` reports 0 vulnerabilities as of 2026-11-11 (react-router-dom 7.18, zod 4.6.7); enforced at high severity in CI.
- Automated route audit: all >80 API routes reject unauthenticated calls except an explicit public list (`test/routes-auth.test.ts`).
- Admins must have 2FA enabled to use `/api/admin/*` whenever the server has `TOTP_ENC_KEY` configured (otherwise admin works without it, because 2FA cannot be offered: set the key in production).
- Not done: external penetration test (brief ready: `PENTEST_BRIEF.md`), no WebAuthn/passkeys, no SMS, no formal threat-model review, no WAF rules beyond Cloudflare defaults, no automated secret rotation. Do not claim certification.

## Hardening phase additions (2026-12-15; see SECURITY_AUDIT.md)
- Login answers are identical for unknown, wrong and locked accounts; progressive lockout (60 s→1 h) with a 24 h counter decay; per-IP, per-pair and per-email limits.
- Password policy 10+ chars with common-word and email checks; reuse blocked; security emails for password/2FA/new-device (when email is configured).
- Sessions: idle timeout 14 d (admin 2 h idle, 12 h absolute), device label + country only (raw User-Agent not stored), new-device detection, session revocation audited.
- Admin: 2FA required and **fail-closed in production**; roles `super_admin`/`support`/`auditor`; password re-entry for suspend and access grant.
- `audit_logs` immutable and kept ≥5 years by DB triggers; incident register append-only; alerts for failed-login bursts, bulk exports, admin bulk access, new roles, 2FA disabled.
- Uploads verified by magic bytes. HSTS and COOP headers on static assets.
- Rights requests with protocol and 15-day deadline for contractors and helpers.
