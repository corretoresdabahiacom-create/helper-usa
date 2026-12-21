# Operations runbook

## Environments
Local (`npm run dev:*`, never real data) → staging (`wrangler deploy --env staging`) → production. Never copy production data into development.

## First production setup (needs the owner's credentials; NOT done yet)
1. Create D1 databases; put the `database_id` in `wrangler.toml` (placeholder `REPLACE_WITH_YOUR_D1_DATABASE_ID` today).
2. Secrets: `wrangler secret put TOTP_ENC_KEY` (32 random bytes, base64), `RESEND_API_KEY`/`EMAIL_FROM` if email, Turnstile keys if used. Vars: `ENVIRONMENT=production`, `APP_ORIGIN=https://<your-domain>`. **With `ENVIRONMENT=production` and no `TOTP_ENC_KEY`, `/api/admin/*` answers 503 by design.**
3. `npm run db:migrate:prod` (back up first, below).
4. First super admin: register normally, verify email, then `wrangler d1 execute DB --remote --command "INSERT INTO administrator_roles (user_id, role, created_at) VALUES ('<user id>','super_admin', datetime('now'))"`; enable 2FA at once. One named account per person; no shared accounts. Review the role list quarterly.
5. GitHub secrets `CLOUDFLARE_API_TOKEN` (Workers+D1 edit only) and `CLOUDFLARE_ACCOUNT_ID` for `deploy.yml`.

## Backup and restore
- Before any migration: `wrangler d1 export DB --remote --output backup-$(date +%F).sql`; store it encrypted, outside the repo, access-restricted.
- D1 Time Travel restores a point in the last ~30 days: `wrangler d1 time-travel restore DB --timestamp=<ISO>`. Note: restoring resurrects messages older than 24 h until the cron erases them again — run maintenance after restore.
- Test restore into **staging** quarterly. `npm run backup-drill` only proves the local schema round-trips (no D1 involved).

## Migrations and rollback
Migrations are forward-only SQL in `migrations/`. Manual reversal scripts live in `migrations-rollback/` (e.g. `0004_down.sql`; it drops the new tables/triggers and loses their data — export first). Prefer rolling the Worker back and keeping additive columns.

## Deploy / rollback of code
Deploy: push to `main` → CI → `deploy.yml` (skipped without secrets). Rollback: `wrangler rollback` (previous Worker version) or revert the commit and redeploy.

## Branch protection (not enabled: it would block direct pushes; owner decides)
Settings → Branches → rule on `main`: require PR, 1 approval (CODEOWNERS), required checks `test`, `e2e`, `secrets-and-deps`, no force-push, no deletion. Enable Dependabot alerts, secret scanning and push protection in Settings → Code security.

## Secret rotation
Rotate on staff change or suspicion: new `TOTP_ENC_KEY` requires re-enrolling 2FA for everyone (secrets are encrypted with it); Resend/Cloudflare tokens at the provider then `wrangler secret put`.

## Periodic checks
Weekly: alerts, Dependabot. Monthly: `npm audit`, privileged-user review, open privacy requests (15-day deadline). Quarterly: restore test, access review, tabletop incident exercise. Yearly: external pen test (`PENTEST_BRIEF.md`) and attorney review.
