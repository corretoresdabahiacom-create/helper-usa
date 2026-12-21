import { Hono } from 'hono';
import { z } from 'zod';
import { audit, HttpError, iso, newId, notFound, parseBody, rateLimit, uid, type Env, type Vars, type Ctx } from '../core';
import { requireAuth } from './auth';

export const PRIVACY_KINDS = ['access', 'correction', 'anonymization', 'blocking', 'deletion', 'portability', 'sharing_info', 'consent_revocation', 'processing_info', 'other'] as const;
const DUE_DAYS = 15; // LGPD art. 19 II: complete declaration within 15 days

const A = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export function newProtocol(now: Date): string {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return `PR-${now.getUTCFullYear()}-${[...b].map((x) => A[x % A.length]).join('')}`;
}
export const dueAt = (now: Date) => iso(new Date(now.getTime() + DUE_DAYS * 86_400_000));

/** Inserts a request and returns {id, protocol, due_at}. Used by the account holder and by the helper portal. */
export async function createPrivacyRequest(c: Ctx, p: { owner: string; type: 'account_holder' | 'helper'; helperId?: string | null; kind: string; details?: string | null }) {
  const now = c.get('now'); const id = newId(); const protocol = newProtocol(now); const due = dueAt(now); const at = iso(now);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO privacy_requests (id, protocol, owner_id, requester_type, helper_id, kind, details, due_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, protocol, p.owner, p.type, p.helperId ?? null, p.kind, p.details ?? null, due, at, at),
    c.env.DB.prepare('INSERT INTO audit_logs (id, scope, owner_id, actor_id, action, entity, entity_id, details, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(newId(), 'data', p.owner, p.type === 'account_holder' ? p.owner : null, 'privacy_request_created', 'privacy_requests', id, JSON.stringify({ kind: p.kind, protocol }), at),
  ]);
  return { id, protocol, due_at: due };
}

/** Account-holder privacy center: the person is identified by their authenticated session. Sensitive kinds also need the password. */
export const privacyRoutes = new Hono<{ Bindings: Env; Variables: Vars }>();
privacyRoutes.use('*', requireAuth);

privacyRoutes.get('/requests', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT r.id, r.protocol, r.requester_type, r.kind, r.details, r.status, r.response, r.due_at, r.created_at, r.closed_at, h.full_name AS helper_name
       FROM privacy_requests r LEFT JOIN helpers h ON h.id = r.helper_id AND h.owner_id = r.owner_id WHERE r.owner_id = ? ORDER BY r.created_at DESC LIMIT 100`).bind(uid(c as any)).all();
  return c.json({ requests: rows.results });
});

privacyRoutes.post('/requests', async (c) => {
  const b = await parseBody(c as any, z.object({ kind: z.enum(PRIVACY_KINDS), details: z.string().trim().max(2000).optional() }));
  await rateLimit(c as any, 'privacy-req', uid(c as any), 10, 86400);
  const r = await createPrivacyRequest(c as any, { owner: uid(c as any), type: 'account_holder', kind: b.kind, details: b.details || null });
  return c.json(r, 201);
});

/** The contractor answers requests raised by their own helpers (the contractor is the controller of helper data). */
privacyRoutes.post('/requests/:id/respond', async (c) => {
  const b = await parseBody(c as any, z.object({ status: z.enum(['in_progress', 'completed', 'rejected']), response: z.string().trim().min(3).max(2000) }));
  const now = iso(c.get('now'));
  const r = await c.env.DB.prepare("UPDATE privacy_requests SET status = ?, response = ?, updated_at = ?, closed_at = CASE WHEN ? = 'in_progress' THEN NULL ELSE ? END WHERE id = ? AND owner_id = ? AND requester_type = 'helper'")
    .bind(b.status, b.response, now, b.status, now, c.req.param('id'), uid(c as any)).run();
  if (!r.meta.changes) throw notFound();
  await audit(c as any, 'data', 'privacy_request_answered', 'privacy_requests', c.req.param('id'), { status: b.status }).run();
  return c.json({ ok: true });
});

/** History of what the person accepted (terms / privacy notice) and which text version, plus helper messaging consents they recorded. */
privacyRoutes.get('/consents', async (c) => {
  const rows = await c.env.DB.prepare('SELECT kind, status, source, doc_version, helper_id, created_at FROM consent_records WHERE owner_id = ? ORDER BY created_at DESC LIMIT 200').bind(uid(c as any)).all();
  return c.json({ consents: rows.results });
});
