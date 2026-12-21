# Data map (LGPD / privacy governance) — draft for the data-protection officer and counsel

Roles: the **contractor** is the controller of the helper data they enter; **Helper Connect's operator** is controller of account, security and legal-acceptance data and *operator* for helper data. Roles follow what is actually done, not the contract label. Counsel must confirm. Placeholders `[FILL IN]` are in `web/src/legal.extra.ts`.

| Data | Purpose | Necessity | Legal basis (to confirm) | Stored | Retention | Shared with | Protection | Deletion |
|---|---|---|---|---|---|---|---|---|
| Account: email, name, business, state/city, language, timezone | Run the account | Required | Contract | D1 `users`, `contractor_profiles` | Until account deletion | Cloudflare (processor) | Per-owner scoping, hashed password (PBKDF2-SHA256) | Self-service deletion removes all rows |
| Password | Authentication | Required | Contract | D1, hash only | Until changed/deleted | — | PBKDF2 100k + salt; never logged | Account deletion |
| TOTP secret, recovery codes | 2FA | Optional | Contract / legitimate interest (security) | D1; secret AES-GCM encrypted, codes hashed | Until disabled/deleted | — | `TOTP_ENC_KEY` Worker secret | Disable or delete account |
| Sessions: token hash, device label (browser·OS), country, last seen | Keep signed in, show devices, detect new devices | Necessary | Contract; legitimate interest (security) | D1 `sessions`, `known_devices` | Expired/revoked purged after 7 days | — | HttpOnly SameSite=Strict cookie; raw User-Agent and IP not stored | Revoke, or account deletion |
| Helper records: name, phone/WhatsApp, skills, notes, evaluations | Contractor's private directory | Chosen by the contractor | Contractor's basis (contract/legitimate interest); messaging by consent | D1 `helpers` etc. | Until contractor deletes | Cloudflare | `owner_id` isolation, 404 on foreign ids | Contractor or account deletion; helper may file a rights request |
| Work, payments, expenses, receivables | Management reports | Chosen by the contractor | Contract; legal obligation of the contractor | D1 | Until deletion | — | Integer cents, owner scoping | Account deletion (voided, not deleted, while active) |
| Messages (+ attachments if R2 on) | Contractor↔helper communication | Needed | Consent recorded per helper | D1 (R2) | **24 h** | Cloudflare; optional Workers AI translation | Server-side expiry in every read | Cron erasure; opt-out stops messages |
| Consent records (kind, status, version, source, time) | Prove acceptance | Required | Legal obligation / exercise of rights | D1 `consent_records` | While account exists; unlinked on deletion | — | Append-style | Account deletion |
| Audit logs (security/admin) | Accountability, forensics | Required | Legitimate interest / legal obligation | D1 `audit_logs` | **≥5 years**, immutable by trigger | — | Triggers block edit/early delete; admin reads need role | Owner/actor link set to NULL on deletion; row kept |
| Privacy requests (protocol, kind, status, answer) | Rights handling | Required | Legal obligation | D1 `privacy_requests` | Anonymized on account deletion | — | Owner scoping | Details nulled on deletion |
| Security incidents + timeline | Incident register | Required | Legal obligation (Res. CD/ANPD 15/2024) | D1 | **≥5 years**, trigger-enforced | Authority/subjects only by human decision | Role `auditor`/`super_admin` | After retention |
| Support requests, abuse reports | Support | Needed | Contract / legitimate interest | D1 | Closed support purged at 730 days | — | `support` role | Cron / deletion |
| IP address (and email, for per-account limits) | Rate limiting, abuse | Necessary | Legitimate interest | D1 `rate_limits` keys, in clear (not in audit logs or sessions) | Purged by cron after ~48 h; **open item:** hash the key if counsel prefers | Cloudflare sees it as network provider | — | Expiry |
| Country (cf-ipcountry) | New-device notice | Optional | Legitimate interest | Session/device row | With session | — | Coarse only | With session |

## Tracker / cookie inventory
| Item | Provider | Data | Purpose | Basis | Consent needed? |
|---|---|---|---|---|---|
| `hc_session` cookie | Helper Connect | Random session token | Authentication | Strictly necessary | No |
| `localStorage` language + notice flag | Helper Connect | Language, "notice seen" | Convenience | Strictly necessary / user choice | No (not sent to server) |
| Cloudflare Turnstile (optional, off until keys set) | Cloudflare | IP, browser signals | Bot check | Legitimate interest (security) | Evaluate with counsel before enabling |
| Analytics, ad pixels, session recording | **None present** | — | — | — | — |

Because there are no non-essential cookies/trackers, the cookie notice is informational and there is no accept/reject banner. If any analytics or advertising is added later, a consent manager (reject = accept in ease, no pre-ticked boxes, scripts blocked until consent) must be built **first**.

## Suppliers / operators
| Supplier | Role | Data | Location | Needs |
|---|---|---|---|---|
| Cloudflare (Workers, D1, optional R2/Workers AI/Turnstile) | Operator | Everything stored | US + global edge | Sign/verify DPA, international-transfer mechanism, sub-processor list, incident terms, D1 Time Travel retention (~30 days) vs 24 h message erasure |
| Resend (optional email) | Operator | Recipient email, notice text | US | DPA, only enabled if configured |
| GitHub | Code host (no customer data) | Source, CI | US | Keep secrets out of repo (scanner in CI) |

Contracting a supplier does not transfer legal responsibility. Counsel decides controller/operator positions.

## Children
The service is for adults (18+; stated in `legal.rights`). There is no age gate or date-of-birth field; helper records are entered by contractors and could in theory concern minors. **Open item:** counsel to decide whether an explicit adult attestation at registration and a warning on helper entry are required (LGPD art. 14).

## Retention summary
Messages 24 h · sessions 7 d after expiry · closed support 730 d · alerts 5 y · audit/incident ≥5 y · account data until deletion.
