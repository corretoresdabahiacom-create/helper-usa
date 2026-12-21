import { Hono } from 'hono';
import { z } from 'zod';
import { audit, auditStmt, HttpError, iso, newId, notFound, nowIso, parseBody, shortText, type Env, type Vars } from '../core';
import { requireAdmin, requireAuth, requireReauth, requireRole } from './auth';
import { runMaintenance } from '../services/messaging';

/** Admin sees accounts/health/support only. Contractor business data (helpers, finances, messages) is NOT readable here, even with a grant: grants only unlock aggregate counts. */
export const adminRoutes = new Hono<{ Bindings: Env; Variables: Vars }>();
adminRoutes.use('*', requireAuth, requireAdmin);

adminRoutes.get('/metrics', async (c) => {
  const one = async (sql: string) => (await c.env.DB.prepare(sql).first<{ n: number }>())?.n ?? 0;
  return c.json({
    users: await one('SELECT COUNT(*) n FROM users'), active_users: await one("SELECT COUNT(*) n FROM users WHERE status = 'active'"),
    helpers: await one('SELECT COUNT(*) n FROM helpers'), active_messages: await one("SELECT COUNT(*) n FROM messages WHERE expiration_status = 'active'"),
    open_abuse_reports: await one("SELECT COUNT(*) n FROM abuse_reports WHERE status <> 'closed'"), open_support: await one("SELECT COUNT(*) n FROM support_requests WHERE status = 'open'"),
    last_job: await c.env.DB.prepare('SELECT job, started_at, finished_at, ok, details FROM job_runs ORDER BY started_at DESC LIMIT 1').first(),
  });
});
adminRoutes.get('/users', requireRole('support'), async (c) => {
  const q = c.req.query('q'); const like = q ? `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%` : '%';
  const rows = await c.env.DB.prepare("SELECT u.id, u.email, u.status, u.created_at, p.full_name, p.state FROM users u JOIN contractor_profiles p ON p.user_id = u.id WHERE u.email LIKE ? ESCAPE '\\' ORDER BY u.created_at DESC LIMIT 200").bind(like).all();
  return c.json({ users: rows.results });
});
adminRoutes.post('/users/:id/status', async (c) => {
  if (c.get('user').adminRole !== 'super_admin') throw new HttpError(403, 'forbidden_role');
  const b = await parseBody(c as any, z.object({ status: z.enum(['active', 'suspended']), reason: shortText(5, 300), password: z.string().max(200) }));
  await requireReauth(c as any, b.password); // critical action: re-enter password
  const id = c.req.param('id');
  if (id === c.get('user').id) throw new HttpError(400, 'cannot_change_self');
  const t = await c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(id).first(); if (!t) throw notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET status = ? WHERE id = ?').bind(b.status, id),
    ...(b.status === 'suspended' ? [c.env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').bind(nowIso(c as any), id)] : []),
    audit(c as any, 'admin', `user_${b.status}`, 'users', id, { reason: b.reason }),
  ]);
  return c.json({ ok: true });
});
/** Support access grant: time-boxed (1h), reason-required, audited. Unlocks only aggregate counts for that account. */
adminRoutes.post('/users/:id/access-grant', requireRole('support'), async (c) => {
  const b = await parseBody(c as any, z.object({ reason: shortText(10, 300), password: z.string().max(200) })); const id = c.req.param('id');
  await requireReauth(c as any, b.password);
  if (!(await c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(id).first())) throw notFound();
  const now = c.get('now'); const gid = newId();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO admin_access_grants (id, admin_id, owner_id, reason, expires_at, created_at) VALUES (?,?,?,?,?,?)').bind(gid, c.get('user').id, id, b.reason, iso(new Date(now.getTime() + 3_600_000)), iso(now)),
    audit(c as any, 'admin', 'access_grant_created', 'users', id, { reason: b.reason }),
  ]);
  return c.json({ id: gid, expires_in_minutes: 60 }, 201);
});
adminRoutes.get('/users/:id/overview', requireRole('support'), async (c) => {
  const id = c.req.param('id');
  const g = await c.env.DB.prepare('SELECT id FROM admin_access_grants WHERE admin_id = ? AND owner_id = ? AND expires_at > ?').bind(c.get('user').id, id, nowIso(c as any)).first();
  if (!g) throw new HttpError(403, 'access_grant_required');
  const n = async (t: string) => (await c.env.DB.prepare(`SELECT COUNT(*) n FROM ${t} WHERE owner_id = ?`).bind(id).first<{ n: number }>())!.n;
  await audit(c as any, 'admin', 'overview_viewed', 'users', id).run();
  return c.json({ helpers: await n('helpers'), projects: await n('projects'), receivables: await n('receivables'), expenses: await n('expenses') });
});
adminRoutes.get('/audit-logs', requireRole('auditor'), async (c) => {
  const scope = c.req.query('scope') === 'admin' ? 'admin' : 'security'; // financial/data logs belong to the contractor
  const rows = await c.env.DB.prepare('SELECT id, scope, owner_id, actor_id, action, entity, created_at FROM audit_logs WHERE scope = ? ORDER BY created_at DESC LIMIT 200').bind(scope).all();
  return c.json({ logs: rows.results });
});
adminRoutes.get('/abuse-reports', requireRole('support'), async (c) => c.json({ reports: (await c.env.DB.prepare('SELECT * FROM abuse_reports ORDER BY created_at DESC LIMIT 200').all()).results }));
adminRoutes.post('/abuse-reports/:id', requireRole('support'), async (c) => {
  const b = await parseBody(c as any, z.object({ status: z.enum(['open', 'reviewing', 'closed']) }));
  const r = await c.env.DB.prepare('UPDATE abuse_reports SET status = ? WHERE id = ?').bind(b.status, c.req.param('id')).run();
  if (!r.meta.changes) throw notFound();
  await audit(c as any, 'admin', 'abuse_report_updated', 'abuse_reports', c.req.param('id'), b).run();
  return c.json({ ok: true });
});
adminRoutes.get('/support', requireRole('support'), async (c) => c.json({ requests: (await c.env.DB.prepare('SELECT * FROM support_requests ORDER BY created_at DESC LIMIT 200').all()).results }));
adminRoutes.post('/support/:id', requireRole('support'), async (c) => {
  const b = await parseBody(c as any, z.object({ status: z.enum(['open', 'answered', 'closed']) }));
  const r = await c.env.DB.prepare('UPDATE support_requests SET status = ? WHERE id = ?').bind(b.status, c.req.param('id')).run();
  if (!r.meta.changes) throw notFound();
  return c.json({ ok: true });
});
adminRoutes.post('/jobs/maintenance', async (c) => {
  if (c.get('user').adminRole !== 'super_admin') throw new HttpError(403, 'forbidden_role');
  return c.json(await runMaintenance(c.env, c.get('now')));
});

// ───── security alerts ─────
adminRoutes.get('/alerts', requireRole('auditor'), async (c) => c.json({ alerts: (await c.env.DB.prepare('SELECT * FROM security_alerts ORDER BY (acknowledged_at IS NOT NULL), created_at DESC LIMIT 200').all()).results }));
adminRoutes.post('/alerts/:id/ack', async (c) => {
  if (c.get('user').adminRole !== 'super_admin') throw new HttpError(403, 'forbidden_role');
  const r = await c.env.DB.prepare('UPDATE security_alerts SET acknowledged_at = ?, acknowledged_by = ? WHERE id = ? AND acknowledged_at IS NULL').bind(nowIso(c as any), c.get('user').id, c.req.param('id')).run();
  if (!r.meta.changes) throw notFound();
  await audit(c as any, 'admin', 'alert_acknowledged', 'security_alerts', c.req.param('id')).run();
  return c.json({ ok: true });
});

// ───── incident register (≥ 5-year retention enforced by DB triggers). Nothing here contacts the ANPD or data subjects: that is a human, legal decision. ─────
const sev = z.enum(['low', 'medium', 'high', 'critical']);
adminRoutes.get('/incidents', requireRole('auditor'), async (c) => c.json({ incidents: (await c.env.DB.prepare('SELECT * FROM security_incidents ORDER BY created_at DESC LIMIT 200').all()).results }));
adminRoutes.get('/incidents/:id', requireRole('auditor'), async (c) => {
  const i = await c.env.DB.prepare('SELECT * FROM security_incidents WHERE id = ?').bind(c.req.param('id')).first(); if (!i) throw notFound();
  return c.json({ incident: i, events: (await c.env.DB.prepare('SELECT at, actor_id, kind, note FROM incident_events WHERE incident_id = ? ORDER BY at').bind(c.req.param('id')).all()).results });
});
adminRoutes.post('/incidents', async (c) => {
  if (c.get('user').adminRole !== 'super_admin') throw new HttpError(403, 'forbidden_role');
  const b = await parseBody(c as any, z.object({ title: shortText(3, 200), severity: sev, description: shortText(5, 4000), detected_at: z.string().datetime().optional(), affected_data: z.string().trim().max(1000).optional(), affected_subjects_estimate: z.number().int().min(0).optional() }));
  const id = newId(); const now = nowIso(c as any);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO security_incidents (id, title, severity, detected_at, description, affected_data, affected_subjects_estimate, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, b.title, b.severity, b.detected_at ?? now, b.description, b.affected_data ?? null, b.affected_subjects_estimate ?? null, c.get('user').id, now, now),
    c.env.DB.prepare('INSERT INTO incident_events (id, incident_id, at, actor_id, kind, note) VALUES (?,?,?,?,?,?)').bind(newId(), id, now, c.get('user').id, 'opened', b.description),
    auditStmt(c.env.DB, { scope: 'admin', ownerId: null, actorId: c.get('user').id, action: 'incident_opened', entity: 'security_incidents', entityId: id, at: now }),
  ]);
  return c.json({ id }, 201);
});
adminRoutes.post('/incidents/:id/update', async (c) => {
  if (c.get('user').adminRole !== 'super_admin') throw new HttpError(403, 'forbidden_role');
  const b = await parseBody(c as any, z.object({
    status: z.enum(['detected', 'triage', 'contained', 'investigating', 'recovered', 'closed']).optional(), severity: sev.optional(), risk_assessment: z.string().trim().max(4000).optional(),
    anpd_required: z.enum(['undetermined', 'yes', 'no']).optional(), anpd_notified: z.boolean().optional(), subjects_notified: z.boolean().optional(), note: shortText(3, 2000),
  }));
  const id = c.req.param('id'); const now = nowIso(c as any);
  const cur = await c.env.DB.prepare('SELECT id FROM security_incidents WHERE id = ?').bind(id).first(); if (!cur) throw notFound();
  const sets: string[] = ['updated_at = ?']; const vals: unknown[] = [now];
  const add = (col: string, v: unknown) => { sets.push(`${col} = ?`); vals.push(v); };
  if (b.status) { add('status', b.status); if (b.status === 'closed') add('closed_at', now); }
  if (b.severity) add('severity', b.severity);
  if (b.risk_assessment !== undefined) add('risk_assessment', b.risk_assessment);
  if (b.anpd_required) add('anpd_required', b.anpd_required);
  if (b.anpd_notified) add('anpd_notified_at', now);       // records that a HUMAN notified the ANPD; the system never sends it
  if (b.subjects_notified) add('subjects_notified_at', now);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE security_incidents SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id),
    c.env.DB.prepare('INSERT INTO incident_events (id, incident_id, at, actor_id, kind, note) VALUES (?,?,?,?,?,?)').bind(newId(), id, now, c.get('user').id, b.status ?? 'note', b.note),
    auditStmt(c.env.DB, { scope: 'admin', ownerId: null, actorId: c.get('user').id, action: 'incident_updated', entity: 'security_incidents', entityId: id, at: now }),
  ]);
  return c.json({ ok: true });
});

// ───── privacy-rights requests (platform answers account-holder requests) ─────
adminRoutes.get('/privacy-requests', requireRole('support'), async (c) => c.json({ requests: (await c.env.DB.prepare("SELECT id, protocol, owner_id, requester_type, kind, status, due_at, created_at, closed_at FROM privacy_requests WHERE requester_type = 'account_holder' ORDER BY (status IN ('completed','rejected')), due_at LIMIT 200").all()).results }));
adminRoutes.post('/privacy-requests/:id', requireRole('support'), async (c) => {
  const b = await parseBody(c as any, z.object({ status: z.enum(['in_progress', 'completed', 'rejected']), response: shortText(3, 2000) }));
  const now = nowIso(c as any);
  const r = await c.env.DB.prepare("UPDATE privacy_requests SET status = ?, response = ?, updated_at = ?, closed_at = CASE WHEN ? = 'in_progress' THEN NULL ELSE ? END WHERE id = ? AND requester_type = 'account_holder'")
    .bind(b.status, b.response, now, b.status, now, c.req.param('id')).run();
  if (!r.meta.changes) throw notFound();
  await audit(c as any, 'admin', 'privacy_request_answered', 'privacy_requests', c.req.param('id'), { status: b.status }).run();
  return c.json({ ok: true });
});
