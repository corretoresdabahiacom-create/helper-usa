# Security & privacy audit — 2026-12-15 (hardening phase)

Scope: this repository (Cloudflare Workers + Hono + D1, React SPA). The master prompt was written for Supabase/PostgreSQL/RLS; the equivalents here are mapped explicitly. **No certification, no absolute-security and no legal-compliance claim is made.** Statuses follow the rule "approved only if actually tested"; evidence = automated tests unless noted.

## 1. Diagnosis (before changes)
| Sev | Finding | Fix |
|---|---|---|
| High | Locked accounts answered 429 `account_locked` → account enumeration | Generic 401 for unknown/wrong/locked |
| High | Admin 2FA failed **open** in production without `TOTP_ENC_KEY` | Fail closed (503) when `ENVIRONMENT=production` |
| High | Upload MIME trusted from client | Magic-byte sniff (JPEG/PNG/WEBP/PDF), size check before parsing |
| Medium | No idle timeout, no device info, no new-device alert | Idle 14 d (admin 2 h idle / 12 h absolute), device label+country, `known_devices`, email notice |
| Medium | No security emails | Password/2FA/reset/new-device/lock notices (best effort, only if Resend configured) |
| Medium | One combined consent checkbox, no document version | Separate terms and privacy acceptance with `doc_version` |
| Medium | Audit log mutable | DB triggers: immutable, ≥5-year retention |
| Medium | No rights-request flow, incident register, cookie policy, alerts, admin role separation | Added (below) |
| Medium | Weak password policy | 10+ chars, letter+digit, ≥4 distinct, common stems, email-in-password, reuse blocked |
| Low | Email rate limit DoS-prone; register timing difference; no CodeQL/Dependabot/secret scan; no HSTS | Fixed / added |

## 2. Implemented
- **Migration** `0004_security_privacy.sql` (+ manual `migrations-rollback/0004_down.sql`): sessions/user columns, `known_devices`, `privacy_requests`, `security_incidents`, `incident_events`, `security_alerts`, role set `super_admin|support|auditor`, immutability/retention triggers.
- **Backend**: `core.ts` (password policy, progressive lock 5→60 s, 8→5 min, 10→15 min, 15→1 h, device helper), `routes/auth.ts`, `routes/admin.ts` (RBAC, password step-up for suspend/grant, alerts, incidents, privacy requests), `routes/privacy.ts`, `routes/portal.ts` (helper rights request), `routes/messages.ts`, `routes/account.ts` (export/deletion cover new tables), `services/alerts.ts`, `services/messaging.ts` (purges + alert cron), `mail.ts`.
- **Frontend**: two consent checkboxes; devices and security-events lists; privacy center (requests with protocol/deadline, consent history, export); recovery-code regeneration; admin alerts/incidents/privacy tabs; helper portal rights request; informational cookie notice; legal docs `cookies` and `rights` (EN/PT/ES); HSTS + COOP headers.
- **Tooling**: `scripts/secret-scan.mjs`, `.github/workflows/security.yml` (secret scan, audit, CodeQL only on public repos), Dependabot, CODEOWNERS, PR template, `scripts/backup-drill.mjs`.
- **RLS equivalent**: no RLS in D1. Isolation is enforced by `owner_id` on every table, composite foreign keys, owner-scoped queries and 404 on foreign ids; tested by IDOR tests and an invariants test (deletion leaves no row for the user in any table).

## 3. Tests executed (this environment, 2026-12-21)
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| `vitest run` | **102/102 passed** (75 existing + 27 new in `test/hardening.test.ts`) |
| `npm run build` | OK |
| Browser E2E (`npm run e2e`, Chromium, workerd + local D1): smoke, helper, finance, expenses/messaging, 2FA/CSP, axe a11y incl. new pages | all "ALL OK", 0 axe violations |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `scripts/secret-scan.mjs` | 93 tracked files, nothing found |
| `scripts/backup-drill.mjs` | 44 tables, 0 mismatches, integrity ok (LOCAL only) |
Firefox/WebKit E2E and CodeQL run only in GitHub CI; not run here.

## 4. Acceptance table
| Requirement | Situação | Evidência | Pendência |
|---|---|---|---|
| RLS | **NÃO APLICÁVEL** (D1 has no RLS) — equivalent isolation **APROVADO** | IDOR/cross-tenant tests (`api`, `hardening`), invariants test | Real-D1 run in staging; external pen test |
| Senhas | **APROVADO** (within Workers limits) | Policy, hashing, generic errors, reuse, reset tests | PBKDF2 100k, not Argon2id (platform limit); no breached-password (HIBP) check |
| Sessões | **APROVADO** | Idle/absolute expiry, revocation, device list, new-device test, cookie flags test | Token rotation on privilege change not implemented |
| MFA | **PARCIAL** | Admin MFA enforced (required/fail-closed tests), recovery codes, regeneration test | Optional for contractors; no passkeys; recovery path for lost admin MFA is manual (DB) |
| APIs | **PARCIAL** | Route-auth sweep, validation, rate limits, CSRF/Origin, upload sniffing, CSP/HSTS static (E2E checks headers) | No external pen test; SSRF/path traversal surface minimal but untested by a third party |
| LGPD | **PARCIAL** | Rights flow, consent versions, data map, deletion/export tests, drafts of policies | Controller details, DPO, legal bases and international-transfer mechanism need counsel; no age gate |
| Cookies | **PARCIAL** | One essential cookie verified by test; policy + informational notice | No accept/reject banner because no non-essential cookies; counsel to confirm; Turnstile if enabled |
| Exclusão | **APROVADO** (code) | Deletion invariants test, export test | Backup/Time Travel retention (~30 d) must be disclosed; not exercised on real D1 |
| Incidentes | **PARCIAL** | Register, append-only/retention triggers, alerts tests, plan doc | Human process/tabletop untested; no automated notification by design |
| Backups | **PARCIAL** | Local export/import drill passes | Real `d1 export` / Time Travel restore untested; not deployed |
| Consumer transparency (pricing, cancellation) | **NÃO APLICÁVEL** | App has no payments or subscriptions today | Revisit before charging users (CDC, withdrawal right) |
| Branch protection / SAST | **PARCIAL** | Workflows written | Not enabled/run on GitHub yet; protection needs owner decision |

## 5. Residual risks
Unreviewed legal drafts; no pen test; not deployed so production configuration is unverified; D1 history keeps deleted messages ~30 days; rate-limit keys hold raw IP/email for ~48 h; lost-admin-MFA recovery is manual; PBKDF2 weaker than Argon2id; no WAF tuning; developers with D1 access could read data (process control, not technical).

## 6. Indicators and audit plan
Track: failed-login rate, lockouts, open alerts age, privacy-request on-time %, 2FA adoption among admins (target 100%), dependency vulnerabilities, time to rotate secrets, restore-test date. Audit plan: weekly alerts; monthly audit/roles review; quarterly restore + access review + tabletop; yearly pen test and legal review.


## Teste de invasão interno automatizado (2026-12-24)

Script reproduzível: `node scripts/pentest.mjs [http://localhost:8787]` (recusa alvos não locais). Roda contra o Worker real (workerd local) com um tenant vítima (A), um atacante (B) e requisições anônimas. **Não substitui um pentest externo de terceiros.**

| Classe | Verificações | Resultado |
|---|---|---|
| Rotas sem login (todos os métodos) | 125 | Bloqueado (401/403/404/405), sem stack trace |
| IDOR/BOLA entre tenants (leitura, edição, exclusão, pagamento, estorno, mensagens, exportação) | ~50 | Bloqueado (404) |
| Mass assignment / escalada (role, status, owner_id, email) | 10 | Bloqueado |
| CSRF / CORS / Origin / text/plain | 6 | Bloqueado após correção 1 |
| SQLi / XSS / JSON malformado / corpo grande | 50+ | Bloqueado; parâmetros de data agora validados (correção 2) |
| Sessão, cookies, enumeração, brute force, reset/verify tokens | 15 | Bloqueado |
| Portal do ajudante (token inválido, rate limit, isolamento) | 10 | Bloqueado |
| Arquivos expostos (.dev.vars, .git, src, traversal) | 15 | Bloqueado |
| Corridas (12 pagamentos paralelos), valores negativos/NaN/overflow | 20 | Bloqueado, sem pagamento a mais |

Resultado final: **310 ataques, 0 bem-sucedidos**.

Achados na 1ª execução e correção:
1. **Baixo – CSRF por `text/plain`:** corpo de qualquer Content-Type era interpretado como JSON. Corrigido em `csrfGuard`: mutações só aceitam `application/json` ou `multipart/form-data` (415). O cabeçalho `X-HC-CSRF` e o Origin já impediam exploração prática; agora há defesa em camadas.
2. **Baixo – datas de consulta sem validação:** `from`/`to` eram ecoados na resposta. Agora `qDate()` valida AAAA-MM-DD (400). Não havia SQL injection (parâmetros sempre via bind).
3. Quatro alertas iniciais eram falsos positivos do próprio script (normalização de URL, limite de taxa de 120, ordem 401/404, bulk sem vazamento) e o script foi ajustado.

Testes de regressão em `test/hardening.test.ts` (suíte: 104/104). Não testado: carga/DoS real, upload R2 (desligado localmente), 2FA ao vivo, infraestrutura Cloudflare em produção.
