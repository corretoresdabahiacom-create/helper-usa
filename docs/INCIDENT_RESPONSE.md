# Incident response plan (draft; validate with counsel and the data-protection officer)

**Nothing in the product contacts the ANPD or data subjects automatically.** The register records what *humans* decided and did.

## 1. Detect
Sources: in-app alerts (`/api/admin/alerts`: failed-login bursts, bulk exports, many-record admin access, new admin role, 2FA disabled, lockout waves, overdue privacy requests), Cloudflare/GitHub notifications (secret scanning, Dependabot, CodeQL), user reports, supplier notices. Review alerts at least weekly (daily during launch).

## 2. Classify
| Severity | Examples | Target |
|---|---|---|
| Critical | Data exfiltration, cross-tenant exposure, admin takeover, leaked production secret | Start now; decide on authority notice within hours |
| High | Credential-stuffing success, unauthorised admin action | Same day |
| Medium | Suspicious bursts, vulnerable dependency reachable | 3 days |
| Low | Hardening gaps | Backlog |

## 3. Contain
Revoke sessions (`DELETE /api/auth/sessions/:id`, password reset revokes all), suspend account (super_admin, password re-auth), rotate secrets (`wrangler secret put`), disable a route by deploying a fix or rollback (RUNBOOK §Rollback), revoke leaked tokens at the provider.

## 4. Investigate and preserve evidence
`audit_logs` are immutable by trigger. Export them before any restore. Record every step as an incident event (`POST /api/admin/incidents/:id/update`, timeline is append-only). Note data categories, number of people, period, causes.

## 5. Decide on notification (human + legal)
Under Res. CD/ANPD 15/2024 the controller must notify the ANPD and affected people **within 3 business days** of knowing of an incident that may cause relevant risk or damage; **do not wait for the end of the investigation** once the elements exist. Record `anpd_required` (yes/no/undetermined), then, after the human has actually notified, tick "ANPD notified"/"subjects notified". Contractors are controllers of their helpers' data: tell affected contractors promptly so they can meet their own duties.

Checklist: ☐ nature and categories of data ☐ number of people ☐ risks ☐ measures taken ☐ date of the incident and of knowledge ☐ DPO contact ☐ counsel validation ☐ notice sent by a human ☐ record kept ≥5 years.

Template (authority/subjects; counsel to finalise): *What happened · when it was found · which data · who is affected · likely consequences · what we did · what you can do · contact [DPO].*

## 6. Recover and prevent
Restore (RUNBOOK), verify tenant isolation tests, fix root cause, add a regression test, update `docs/SECURITY_AUDIT.md`, post-mortem within 14 days.

## 7. Register
`security_incidents` + `incident_events`; DB triggers refuse deletion before 5 years and refuse editing events.
