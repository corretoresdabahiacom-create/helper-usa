import { newId, type Env } from '../core';

/** Rule-based security alerts, evaluated by the scheduled job. De-duplicated by key so a condition raises one alert per window. Alerts are for admins; they never message end users. */
export async function evaluateAlerts(env: Env, now: Date): Promise<number> {
  const db = env.DB; const at = now.toISOString(); let created = 0;
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const H = 3_600_000;
  const raise = async (rule: string, key: string, severity: 'info' | 'medium' | 'high', subject: string | null, details: unknown) => {
    const r = await db.prepare('INSERT OR IGNORE INTO security_alerts (id, rule, dedupe_key, severity, subject_id, details, created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(newId(), rule, key, severity, subject, JSON.stringify(details), at).run();
    created += r.meta?.changes ?? 0;
  };
  const hour = Math.floor(now.getTime() / H); const day = Math.floor(now.getTime() / (24 * H));

  // 1) credential-stuffing signal: many failed sign-ins on one account within an hour
  for (const r of (await db.prepare("SELECT owner_id, COUNT(*) n FROM audit_logs WHERE scope='security' AND action IN ('login_failed','login_2fa_failed') AND created_at > ? AND owner_id IS NOT NULL GROUP BY owner_id HAVING n >= 10").bind(ago(H)).all<any>()).results)
    await raise('failed_logins_burst', `failed_logins:${r.owner_id}:${hour}`, 'medium', r.owner_id, { failures_last_hour: r.n });
  // 2) repeated full-account exports (possible exfiltration)
  for (const r of (await db.prepare("SELECT owner_id, COUNT(*) n FROM audit_logs WHERE action='account_export' AND created_at > ? AND owner_id IS NOT NULL GROUP BY owner_id HAVING n >= 3").bind(ago(24 * H)).all<any>()).results)
    await raise('bulk_export', `export:${r.owner_id}:${day}`, 'medium', r.owner_id, { exports_last_24h: r.n });
  // 3) admins opening many customer overviews / grants (access to many records)
  for (const r of (await db.prepare("SELECT actor_id, COUNT(*) n FROM audit_logs WHERE scope='admin' AND action IN ('access_grant_created','overview_viewed') AND created_at > ? AND actor_id IS NOT NULL GROUP BY actor_id HAVING n >= 10").bind(ago(H)).all<any>()).results)
    await raise('admin_many_records', `admin_access:${r.actor_id}:${hour}`, 'high', r.actor_id, { actions_last_hour: r.n });
  // 4) permission changes: an admin role created in the last 24 h (roles are only ever inserted directly in the database)
  for (const r of (await db.prepare('SELECT user_id, role FROM administrator_roles WHERE created_at > ?').bind(ago(24 * H)).all<any>()).results)
    await raise('admin_role_created', `admin_role:${r.user_id}`, 'high', r.user_id, { role: r.role });
  // 5) security setting changes: 2FA turned off
  for (const r of (await db.prepare("SELECT id, owner_id FROM audit_logs WHERE scope='security' AND action='2fa_disabled' AND created_at > ?").bind(ago(24 * H)).all<any>()).results)
    await raise('two_factor_disabled', `2fa_off:${r.id}`, 'info', r.owner_id, {});
  // 6) account lockouts burst across the platform (possible distributed attack)
  const lk = await db.prepare("SELECT COUNT(*) n FROM audit_logs WHERE scope='security' AND action='account_locked' AND created_at > ?").bind(ago(H)).first<{ n: number }>();
  if ((lk?.n ?? 0) >= 20) await raise('lockout_wave', `lockouts:${hour}`, 'high', null, { lockouts_last_hour: lk!.n });
  // 7) overdue privacy requests (LGPD deadline)
  for (const r of (await db.prepare("SELECT id, protocol FROM privacy_requests WHERE status IN ('received','in_progress') AND due_at < ?").bind(at).all<any>()).results)
    await raise('privacy_request_overdue', `privacy_due:${r.id}`, 'high', r.id, { protocol: r.protocol });
  return created;
}
