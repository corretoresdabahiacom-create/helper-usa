# Known limitations
1. Not deployed; GitHub push and Cloudflare deploy were not performed (no authorization/credentials). CI/deploy workflows are written but never run.
2. API tests use a SQLite shim, not real D1 (browser E2E runs on real workerd + local D1). Accessibility checked with axe only, no manual screen-reader testing; Firefox/WebKit are covered by CI only; never QA'd on physical devices.
3. No automatic payments, payroll, tax filing; no real WhatsApp API (only wa.me links); no GPS/time-clock.
4. Attachments (R2) and translation (Workers AI) are disabled without bindings and return 501/503 — no fake behavior.
5. Email needs Resend config; otherwise only dev tokens in non-production.
6. Single currency per report; multi-currency conversion not supported.
7. Legal pages are drafts. 2FA is optional for contractors (enforced for admins when TOTP_ENC_KEY is set), no passkeys/SSO; Turnstile works only once you add keys.
8. Hardening (2026-12): no RLS on D1 (owner scoping instead); PBKDF2 not Argon2id; no breached-password check; contractor MFA optional; lost-admin-MFA recovery is manual SQL; real D1 backup/restore and deployment untested; rate-limit keys hold raw IP/email ~48 h; no age gate; no consumer-billing flows exist.
9. D1 free-tier limits apply (see COSTS_AND_COMPETITORS.md).
