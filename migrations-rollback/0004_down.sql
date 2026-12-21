-- Manual rollback of 0004. D1 has no automatic down-migrations: take a backup first
-- (see docs/RUNBOOK.md: `wrangler d1 export` or D1 Time Travel), then run with `wrangler d1 execute DB --remote --file=...`.
-- Data created by 0004 features (privacy requests, incidents, alerts, device history) is DISCARDED by this script.
DROP TRIGGER IF EXISTS trg_incident_event_retention;
DROP TRIGGER IF EXISTS trg_incident_event_append_only;
DROP TRIGGER IF EXISTS trg_incident_retention;
DROP TRIGGER IF EXISTS trg_audit_retention;
DROP TRIGGER IF EXISTS trg_audit_immutable;
DROP TABLE IF EXISTS security_alerts;
DROP TABLE IF EXISTS incident_events;
DROP TABLE IF EXISTS security_incidents;
DROP TABLE IF EXISTS privacy_requests;
DROP TABLE IF EXISTS known_devices;
-- Roles: 'auditor' is not allowed by the old CHECK, so demote auditors to 'support' first.
UPDATE administrator_roles SET role = 'support' WHERE role = 'auditor';
CREATE TABLE administrator_roles_old (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('super_admin','support')), created_at TEXT NOT NULL);
INSERT INTO administrator_roles_old SELECT user_id, role, created_at FROM administrator_roles;
DROP TABLE administrator_roles;
ALTER TABLE administrator_roles_old RENAME TO administrator_roles;
-- SQLite >= 3.35 can drop columns:
ALTER TABLE consent_records DROP COLUMN doc_version;
ALTER TABLE users DROP COLUMN last_failed_at;
ALTER TABLE users DROP COLUMN password_changed_at;
ALTER TABLE sessions DROP COLUMN country;
ALTER TABLE sessions DROP COLUMN device_sig;
ALTER TABLE sessions DROP COLUMN device_label;
ALTER TABLE sessions DROP COLUMN last_seen_at;
-- Finally remove the migration record so it can be re-applied: DELETE FROM d1_migrations WHERE name = '0004_security_privacy.sql';
