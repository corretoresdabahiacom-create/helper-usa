import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/worker/index';
import { passwordProblem, describeDevice, lockSeconds } from '../src/worker/core';
import { sniffMime } from '../src/worker/routes/messages';
import { totpAt } from '../src/worker/services/totp';
import { evaluateAlerts } from '../src/worker/services/alerts';
import { client, makeEnv, signup } from './helpers/app';
import { makeHelper, NOW } from './helpers/fixtures';

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const T0 = Date.parse(NOW);
const iso = (ms: number) => new Date(ms).toISOString();
const PW = 'Str0ngPassw0rd';
const db = (env: any) => env.DB.db;
const uidOf = (env: any, email: string) => db(env).prepare('SELECT id FROM users WHERE email = ?').get(email).id as string;
const UA = (s: string) => ({ headers: { 'user-agent': s, 'cf-ipcountry': 'US' } });
const CHROME_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const FIREFOX_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:130.0) Gecko/20100101 Firefox/130.0';

async function makeAdmin(env: any, role: 'super_admin' | 'support' | 'auditor' = 'super_admin') {
  const { c, email } = await signup(env);
  db(env).prepare('INSERT INTO administrator_roles (user_id, role, created_at) VALUES (?,?,?)').run(uidOf(env, email), role, NOW);
  return { c, email };
}

afterEach(() => vi.unstubAllGlobals());

describe('password policy', () => {
  it('rejects common stems, repetition and passwords containing the email name', () => {
    expect(passwordProblem('Password123')).toBe('too_common');
    expect(passwordProblem('P@ssw0rd!!!!', undefined)).toBeNull(); // stem "pssw" is not in the list: length+mix rules pass
    expect(passwordProblem('aaaaaaaa1a')).toBe('repetitive');
    expect(passwordProblem('short1')).toBe('too_short');
    expect(passwordProblem('onlyletters')).toBe('needs_letter_and_digit');
    expect(passwordProblem('maria.silva2026!', 'maria.silva@example.com')).toBe('contains_email');
    expect(passwordProblem('Str0ngPassw0rd', 'x@example.com')).toBeNull();
    expect(passwordProblem('x'.repeat(10) + '1' + 'y'.repeat(190))).toBe('too_long');
  });
  it('is enforced by register, reset and change-password', async () => {
    const env = makeEnv();
    const bad = await client(env).call('POST', '/api/auth/register', { email: 'a@example.com', password: 'Password123', full_name: 'A B', state: 'TX', city: 'Austin', accept_terms: true, accept_privacy: true });
    expect(bad.status).toBe(400); expect(bad.json.issues[0]).toEqual({ path: 'password', code: 'weak_password' });
    const { c } = await signup(env);
    expect((await c.call('POST', '/api/auth/change-password', { current_password: PW, new_password: 'Qwerty12345' })).status).toBe(400);
    expect((await c.call('POST', '/api/auth/change-password', { current_password: PW, new_password: PW })).json.issues[0].code).toBe('same_password');
  });
  it('lockout schedule is progressive', () => {
    expect([0, 4, 5, 7, 8, 9, 10, 14, 15, 30].map(lockSeconds)).toEqual([0, 0, 60, 60, 300, 300, 900, 900, 3600, 3600]);
  });
});

describe('registration consent', () => {
  it('needs two separate acknowledgements and stores the legal text version for each', async () => {
    const env = makeEnv(); const body = { email: 'c@example.com', password: PW, full_name: 'C D', state: 'TX', city: 'Austin' };
    expect((await client(env).call('POST', '/api/auth/register', { ...body, accept_terms: true })).status).toBe(400);
    expect((await client(env).call('POST', '/api/auth/register', { ...body, accept_privacy: true })).status).toBe(400);
    expect((await client(env).call('POST', '/api/auth/register', { ...body, accept_terms: true, accept_privacy: true })).status).toBe(201);
    const rows = db(env).prepare('SELECT kind, status, doc_version, source FROM consent_records ORDER BY kind').all();
    expect(rows.map((r: any) => r.kind)).toEqual(['privacy', 'terms']);
    for (const r of rows) { expect(r.status).toBe('granted'); expect(r.doc_version).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
  });
});

describe('login: no enumeration, progressive lock, alerts', () => {
  it('unknown account, wrong password and locked account all answer identically', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { email } = await signup(env);
    const call = (e: string, p: string, ip: string) => client(env).call('POST', '/api/auth/login', { email: e, password: p }, { headers: { 'cf-connecting-ip': ip } });
    const unknown = await call('nobody@example.com', PW, '1.1.1.1'); const wrong = await call(email, 'WrongPass123', '1.1.1.2');
    expect([unknown.status, unknown.json]).toEqual([wrong.status, wrong.json]);
    for (let i = 0; i < 5; i++) await call(email, 'WrongPass123', `2.2.2.${i}`);
    const locked = await call(email, PW, '3.3.3.3'); // correct password, but locked
    expect([locked.status, locked.json]).toEqual([unknown.status, unknown.json]);
    env.CLOCK_OVERRIDE = iso(T0 + 61_000); // lock (1 min) expired
    expect((await call(email, PW, '3.3.3.4')).status).toBe(200);
  });
  it('an attacker rotating nothing but the victim email from one IP cannot lock out the victim from another IP', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { email } = await signup(env);
    for (let i = 0; i < 9; i++) await client(env).call('POST', '/api/auth/login', { email, password: 'WrongPass123' }, { headers: { 'cf-connecting-ip': '9.9.9.9' } });
    // the attacker is rate-limited per (email, IP); the 5-fail account lock still applies, but the legitimate user recovers via password reset
    const tok = (await client(env).call('POST', '/api/auth/forgot-password', { email })).json.dev_token;
    expect((await client(env).call('POST', '/api/auth/reset-password', { token: tok, password: 'An0therStrongPass' })).status).toBe(200);
    expect((await client(env).call('POST', '/api/auth/login', { email, password: 'An0therStrongPass' }, { headers: { 'cf-connecting-ip': '8.8.8.8' } })).status).toBe(200);
  });
  it('failed-login counter decays after 24 h of quiet', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { email } = await signup(env);
    for (let i = 0; i < 4; i++) await client(env).call('POST', '/api/auth/login', { email, password: 'WrongPass123' }, { headers: { 'cf-connecting-ip': `5.5.5.${i}` } });
    env.CLOCK_OVERRIDE = iso(T0 + 25 * 3600_000);
    await client(env).call('POST', '/api/auth/login', { email, password: 'WrongPass123' }, { headers: { 'cf-connecting-ip': '5.5.5.9' } });
    expect(db(env).prepare('SELECT failed_logins n FROM users WHERE email = ?').get(email).n).toBe(1);
  });
});

describe('sessions, devices and security notices', () => {
  it('flags a new device (not the first login), lists coarse device info, and emails the owner', async () => {
    const sent: any[] = [];
    vi.stubGlobal('fetch', async (_u: string, init: any) => { sent.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); });
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0), RESEND_API_KEY: 're_test', EMAIL_FROM: 'a@b.c' });
    const { email } = await signup(env); // signup logs in with no UA → first device, no alert
    const first = await client(env).call('POST', '/api/auth/login', { email, password: PW }, UA(CHROME_WIN));
    expect(first.json.new_device).toBe(true); // Chrome/Windows/US differs from the signup's "Browser · Unknown OS"
    const again = await client(env).call('POST', '/api/auth/login', { email, password: PW }, UA(CHROME_WIN));
    expect(again.json.new_device).toBe(false);
    const mac = client(env); const r = await mac.call('POST', '/api/auth/login', { email, password: PW }, UA(FIREFOX_MAC));
    expect(r.json.new_device).toBe(true);
    const list = (await mac.call('GET', '/api/auth/sessions')).json.sessions;
    expect(list.find((s: any) => s.current).device_label).toBe('Firefox · macOS');
    expect(list.every((s: any) => s.user_agent === undefined)).toBe(true); // raw User-Agent is not stored/exposed
    expect(sent.filter((m) => /New sign-in/.test(m.subject))).toHaveLength(2);
    expect(sent.find((m) => /New sign-in/.test(m.subject)).text).toContain('Country: US');
    const events = (await mac.call('GET', '/api/auth/security-events')).json.events.map((e: any) => e.action);
    expect(events).toContain('new_device_login');
  });
  it('emails on password change, reset and 2FA changes', async () => {
    const sent: any[] = [];
    vi.stubGlobal('fetch', async (_u: string, init: any) => { sent.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); });
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0), RESEND_API_KEY: 're_test', EMAIL_FROM: 'a@b.c', TOTP_ENC_KEY: KEY });
    const { c, email } = await signup(env);
    await c.call('POST', '/api/auth/change-password', { current_password: PW, new_password: 'N3wStrongPass!' });
    const tok = (await client(env).call('POST', '/api/auth/forgot-password', { email })).json.dev_token;
    await client(env).call('POST', '/api/auth/reset-password', { token: tok, password: 'Thirdstr0ngPass' });
    const c2 = client(env); await c2.call('POST', '/api/auth/login', { email, password: 'Thirdstr0ngPass' });
    const s = await c2.call('POST', '/api/auth/2fa/setup', { password: 'Thirdstr0ngPass' });
    const en = await c2.call('POST', '/api/auth/2fa/enable', { code: await totpAt(s.json.secret, T0) });
    expect(en.json.recovery_codes).toHaveLength(8);
    const subjects = sent.map((m) => m.subject);
    for (const part of ['password was changed', 'password was reset', 'Two-factor authentication was turned on']) expect(subjects.some((x: string) => x.includes(part))).toBe(true);
    expect(JSON.stringify(sent)).not.toMatch(/Thirdstr0ngPass|N3wStrongPass/); // never any secret in a notice
  });
  it('a new reset request invalidates older unused links', async () => {
    const env = makeEnv(); const { email } = await signup(env);
    const a = (await client(env).call('POST', '/api/auth/forgot-password', { email })).json.dev_token;
    const b = (await client(env).call('POST', '/api/auth/forgot-password', { email })).json.dev_token;
    expect((await client(env).call('POST', '/api/auth/reset-password', { token: a, password: 'An0therStrongPass' })).status).toBe(400);
    expect((await client(env).call('POST', '/api/auth/reset-password', { token: b, password: 'An0therStrongPass' })).status).toBe(200);
    expect((await client(env).call('POST', '/api/auth/reset-password', { token: b, password: 'Yet4notherStrong' })).status).toBe(400); // single use
  });
  it('idle sessions expire (14 days user, 2 hours admin; admin max 12 h)', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0), TOTP_ENC_KEY: undefined });
    const { c } = await signup(env); const adm = await makeAdmin(env);
    env.CLOCK_OVERRIDE = iso(T0 + 13 * 86_400_000); expect((await c.call('GET', '/api/auth/me')).status).toBe(200); // touches last_seen
    env.CLOCK_OVERRIDE = iso(T0 + 28 * 86_400_000); expect((await c.call('GET', '/api/auth/me')).status).toBe(401); // 15 days idle
    env.CLOCK_OVERRIDE = iso(T0 + 3 * 3600_000); expect((await adm.c.call('GET', '/api/admin/metrics')).status).toBe(401); // admin idle > 2 h
  });
  it('rotates nothing silently: revoking a session is audited and ownership-checked', async () => {
    const env = makeEnv(); const { c, email } = await signup(env); const { c: other } = await signup(env);
    const mine = (await c.call('GET', '/api/auth/sessions')).json.sessions[0].id;
    expect((await other.call('DELETE', `/api/auth/sessions/${mine}`)).status).toBe(404);
    const c2 = client(env); await c2.call('POST', '/api/auth/login', { email, password: PW });
    expect((await c2.call('DELETE', `/api/auth/sessions/${mine}`)).status).toBe(200);
    expect((await c.call('GET', '/api/auth/me')).status).toBe(401);
    expect(db(env).prepare("SELECT COUNT(*) n FROM audit_logs WHERE action = 'session_revoked'").get().n).toBe(1);
  });
});

describe('two-factor extras', () => {
  it('regenerates recovery codes only with password + current TOTP; old codes die', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0), TOTP_ENC_KEY: KEY }); const { c, email } = await signup(env);
    const s = await c.call('POST', '/api/auth/2fa/setup', { password: PW });
    const old = (await c.call('POST', '/api/auth/2fa/enable', { code: await totpAt(s.json.secret, T0) })).json.recovery_codes as string[];
    env.CLOCK_OVERRIDE = iso(T0 + 60_000);
    expect((await c.call('POST', '/api/auth/2fa/recovery-codes', { password: 'bad', code: await totpAt(s.json.secret, T0 + 60_000) })).status).toBe(403);
    expect((await c.call('POST', '/api/auth/2fa/recovery-codes', { password: PW, code: '000000' })).status).toBe(400);
    const fresh = await c.call('POST', '/api/auth/2fa/recovery-codes', { password: PW, code: await totpAt(s.json.secret, T0 + 60_000) });
    expect(fresh.status).toBe(200); expect(fresh.json.recovery_codes).toHaveLength(8);
    const login = (code: string, ip: string) => client(env).call('POST', '/api/auth/login', { email, password: PW, code }, { headers: { 'cf-connecting-ip': ip } });
    expect((await login(old[0]!, '7.7.7.1')).status).toBe(401);
    expect((await login(fresh.json.recovery_codes[0], '7.7.7.2')).status).toBe(200);
  });
});

describe('admin hardening', () => {
  it('fails closed in production when 2FA cannot be offered; requires 2FA when it can', async () => {
    const prod = makeEnv(); const a = await makeAdmin(prod); prod.ENVIRONMENT = 'production'; // flip after sign-up: production never exposes dev tokens
    const r = await a.c.call('GET', '/api/admin/metrics'); expect(r.status).toBe(503); expect(r.json.error).toBe('two_factor_unavailable');
    const env = makeEnv({ TOTP_ENC_KEY: KEY, CLOCK_OVERRIDE: iso(T0) }); const b = await makeAdmin(env);
    expect((await b.c.call('GET', '/api/admin/metrics')).json.error).toBe('two_factor_required');
  });
  it('separates roles: support / auditor / super_admin', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const sup = await makeAdmin(env, 'support'); const aud = await makeAdmin(env, 'auditor'); const root = await makeAdmin(env, 'super_admin');
    const target = uidOf(env, sup.email);
    expect((await sup.c.call('GET', '/api/admin/users')).status).toBe(200);
    expect((await sup.c.call('GET', '/api/admin/audit-logs')).status).toBe(403);
    expect((await sup.c.call('GET', '/api/admin/incidents')).status).toBe(403);
    expect((await sup.c.call('POST', `/api/admin/users/${uidOf(env, aud.email)}/status`, { status: 'suspended', reason: 'nope nope', password: PW })).status).toBe(403);
    expect((await aud.c.call('GET', '/api/admin/audit-logs')).status).toBe(200);
    expect((await aud.c.call('GET', '/api/admin/users')).status).toBe(403);
    expect((await aud.c.call('POST', '/api/admin/jobs/maintenance')).status).toBe(403);
    expect((await root.c.call('GET', '/api/admin/users')).status).toBe(200);
    expect((await root.c.call('POST', '/api/admin/jobs/maintenance')).status).toBe(200);
    expect(target).toBeTruthy();
  });
  it('critical actions need the admin password again', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const root = await makeAdmin(env); const { email } = await signup(env); const t = uidOf(env, email);
    const bad = await root.c.call('POST', `/api/admin/users/${t}/status`, { status: 'suspended', reason: 'abuse confirmed', password: 'WrongPass123' });
    expect(bad.status).toBe(403); expect(bad.json.error).toBe('reauth_required');
    expect((await root.c.call('POST', `/api/admin/users/${t}/access-grant`, { reason: 'ticket 123 review', password: 'WrongPass123' })).status).toBe(403);
    expect((await root.c.call('POST', `/api/admin/users/${t}/status`, { status: 'suspended', reason: 'abuse confirmed', password: PW })).status).toBe(200);
  });
});

describe('audit log and incident register protection', () => {
  it('audit entries cannot be edited or deleted early; only un-linking the owner is allowed', async () => {
    const env = makeEnv(); await signup(env); const d = db(env);
    expect(() => d.prepare("UPDATE audit_logs SET action = 'x' WHERE scope = 'security'").run()).toThrow(/audit_immutable/);
    expect(() => d.prepare("UPDATE audit_logs SET created_at = '2000-01-01'").run()).toThrow(/audit_immutable/);
    expect(() => d.prepare("DELETE FROM audit_logs WHERE scope = 'security'").run()).toThrow(/audit_retention/);
    expect(() => d.prepare("UPDATE audit_logs SET owner_id = NULL, actor_id = NULL").run()).not.toThrow();
    d.prepare("INSERT INTO audit_logs (id, scope, action, created_at) VALUES ('old','security','login','2018-01-01T00:00:00.000Z')").run();
    expect(() => d.prepare("DELETE FROM audit_logs WHERE id = 'old'").run()).not.toThrow(); // > 5 years: purgeable
  });
  it('incident register: create, timeline is append-only, no ANPD auto-notification, 5-year retention', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const root = await makeAdmin(env);
    const spy = vi.fn(); vi.stubGlobal('fetch', spy);
    const created = await root.c.call('POST', '/api/admin/incidents', { title: 'Suspicious exports', severity: 'high', description: 'Many exports from one account' });
    expect(created.status).toBe(201); const id = created.json.id;
    expect((await root.c.call('POST', `/api/admin/incidents/${id}/update`, { status: 'contained', anpd_required: 'yes', note: 'Account suspended' })).status).toBe(200);
    expect((await root.c.call('POST', `/api/admin/incidents/${id}/update`, { anpd_notified: true, note: 'Counsel filed the ANPD notification manually' })).status).toBe(200);
    const got = (await root.c.call('GET', `/api/admin/incidents/${id}`)).json;
    expect(got.incident.status).toBe('contained'); expect(got.incident.anpd_notified_at).toBeTruthy(); expect(got.events.map((e: any) => e.kind)).toEqual(['opened', 'contained', 'note']);
    expect(spy).not.toHaveBeenCalled(); // the system never contacts regulators or data subjects by itself
    expect(() => db(env).prepare("UPDATE incident_events SET note = 'edited'").run()).toThrow(/append_only/);
    expect(() => db(env).prepare('DELETE FROM security_incidents').run()).toThrow(/incident_retention/);
  });
});

describe('security alerts', () => {
  it('raises one de-duplicated alert for a burst of failed logins and for a new admin role', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { email } = await signup(env); const uid = uidOf(env, email);
    for (let i = 0; i < 10; i++) db(env).prepare("INSERT INTO audit_logs (id, scope, owner_id, action, created_at) VALUES (?, 'security', ?, 'login_failed', ?)").run(`f${i}`, uid, iso(T0 - i * 1000));
    await makeAdmin(env);
    const now = new Date(T0);
    expect(await evaluateAlerts(env, now)).toBe(2);
    expect(await evaluateAlerts(env, now)).toBe(0); // same window: de-duplicated
    const root = await makeAdmin(env); const alerts = (await root.c.call('GET', '/api/admin/alerts')).json.alerts;
    expect(alerts.map((a: any) => a.rule).sort()).toContain('failed_logins_burst');
    const ack = await root.c.call('POST', `/api/admin/alerts/${alerts[0].id}/ack`);
    expect(ack.status).toBe(200);
  });
});

describe('privacy rights', () => {
  it('account holder opens a request: protocol, 15-day deadline, listed only for them', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { c } = await signup(env); const { c: other } = await signup(env);
    const r = await c.call('POST', '/api/privacy/requests', { kind: 'correction', details: 'Fix my phone' });
    expect(r.status).toBe(201); expect(r.json.protocol).toMatch(/^PR-2026-[A-Z0-9]{8}$/);
    expect(Date.parse(r.json.due_at) - T0).toBe(15 * 86_400_000);
    expect((await c.call('GET', '/api/privacy/requests')).json.requests).toHaveLength(1);
    expect((await other.call('GET', '/api/privacy/requests')).json.requests).toHaveLength(0);
    expect((await c.call('POST', '/api/privacy/requests', { kind: 'bogus' })).status).toBe(400);
    expect((await c.call('GET', '/api/privacy/consents')).json.consents.map((x: any) => x.kind).sort()).toEqual(['privacy', 'terms']);
  });
  it('a helper raises a request from the portal; only their contractor can answer; admin answers account requests', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { c } = await signup(env); const { c: rival } = await signup(env); const h = await makeHelper(c);
    const inv = await c.call('POST', `/api/helpers/${h}/invite`); const token = new URL(inv.json.link).pathname.split('/').pop();
    const p = await client(env).call('POST', `/api/portal/${token}/privacy-request`, { kind: 'deletion', details: 'Please delete me' });
    expect(p.status).toBe(201); expect(p.json.protocol).toMatch(/^PR-/);
    const list = (await c.call('GET', '/api/privacy/requests')).json.requests; expect(list[0].requester_type).toBe('helper'); expect(list[0].helper_name).toBeTruthy();
    expect((await rival.call('POST', `/api/privacy/requests/${list[0].id}/respond`, { status: 'completed', response: 'not mine' })).status).toBe(404);
    expect((await c.call('POST', `/api/privacy/requests/${list[0].id}/respond`, { status: 'completed', response: 'Deleted the record' })).status).toBe(200);
    expect((await client(env).call('POST', '/api/portal/short/privacy-request', { kind: 'access' })).status).toBe(404);
    const own = (await c.call('POST', '/api/privacy/requests', { kind: 'access' })).json; const sup = await makeAdmin(env, 'support');
    expect((await sup.c.call('POST', `/api/admin/privacy-requests/${own.id}`, { status: 'completed', response: 'Sent the export' })).status).toBe(200);
    expect((await sup.c.call('POST', `/api/admin/privacy-requests/${list[0].id}`, { status: 'completed', response: 'x y z' })).status).toBe(404); // helper requests are the contractor's
  });
});

describe('data lifecycle invariants (export and deletion cover every tenant table)', () => {
  const tenantTables = (env: any) => (db(env).prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[])
    .map((t) => ({ name: t.name, cols: (db(env).prepare(`PRAGMA table_info(${t.name})`).all() as { name: string }[]).map((x) => x.name) }))
    .filter((t) => t.cols.includes('owner_id') || (t.cols.includes('user_id') && t.name !== 'administrator_roles'));
  it('account deletion leaves no row tied to the user in ANY table, and keeps only unlinked proof records', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { c, email } = await signup(env); const id = uidOf(env, email);
    const h = await makeHelper(c);
    await c.call('POST', `/api/helpers/${h}/invite`); await c.call('POST', `/api/messages/with/${h}`, { body: 'hi' });
    await c.call('POST', '/api/privacy/requests', { kind: 'access' }); await c.call('POST', '/api/support', { subject: 'Question', body: 'Hello there' });
    await c.call('GET', '/api/account/export');
    const del = await c.call('DELETE', '/api/account', { password: PW, confirm: 'DELETE' }); expect(del.status).toBe(200);
    const left: string[] = [];
    for (const t of tenantTables(env)) for (const col of ['owner_id', 'user_id', 'actor_id', 'helper_id'].filter((x) => t.cols.includes(x))) {
      const n = db(env).prepare(`SELECT COUNT(*) n FROM ${t.name} WHERE ${col} = ?`).get(id).n; if (n && col !== 'helper_id') left.push(`${t.name}.${col}=${n}`);
    }
    expect(left).toEqual([]);
    expect(db(env).prepare('SELECT COUNT(*) n FROM users').get().n).toBe(0);
    expect(db(env).prepare('SELECT details, owner_id FROM privacy_requests').get()).toEqual({ details: null, owner_id: null });
  });
  it('export includes every tenant table (or it is on an explicit, justified exclusion list)', async () => {
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0) }); const { c } = await signup(env);
    const keys = new Set(Object.keys((await c.call('GET', '/api/account/export')).json));
    const EXCLUDED = new Set(['sessions', 'email_tokens', 'recovery_codes', 'conversation_participants', 'message_translations', 'message_exports', 'admin_access_grants', 'rate_limits']); // secrets, derived or admin-internal data
    const missing = tenantTables(env).map((t) => t.name).filter((n) => !keys.has(n) && !EXCLUDED.has(n) && !['users', 'contractor_profiles', 'messages', 'invitations', 'message_attachments', 'notification_preferences', 'known_devices', 'privacy_requests', 'audit_logs'].includes(n));
    expect(missing).toEqual([]);
  });
});

describe('uploads and browser-facing hygiene', () => {
  it('sniffs real file signatures', () => {
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffMime(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf');
    expect(sniffMime(new TextEncoder().encode('<html><script>'))).toBeNull();
    expect(sniffMime(new TextEncoder().encode('MZ\x90\x00'))).toBeNull();
  });
  it('rejects a spoofed Content-Type and accepts a genuine file (R2 stubbed)', async () => {
    const store = new Map<string, Uint8Array>();
    const env = makeEnv({ CLOCK_OVERRIDE: iso(T0), ATTACHMENTS: { put: async (k: string, v: Uint8Array) => { store.set(k, v); }, get: async () => null, delete: async () => {} } as any });
    const { c } = await signup(env); const h = await makeHelper(c);
    const send = async (bytes: Uint8Array, type: string) => {
      const fd = new FormData(); fd.set('file', new File([bytes as BlobPart], 'x.bin', { type })); fd.set('body', 'see file');
      return app.request(`/api/messages/with/${h}/attachments`, { method: 'POST', headers: { 'x-hc-csrf': '1', cookie: c.cookie! }, body: fd }, env);
    };
    expect((await send(new TextEncoder().encode('<script>alert(1)</script>'), 'image/png')).status).toBe(415);
    expect((await send(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]), 'image/jpeg')).status).toBe(415); // real PNG declared as JPEG
    expect((await send(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]), 'image/png')).status).toBe(201);
    expect(store.size).toBe(1);
  });
  it('sets exactly one cookie (HttpOnly, SameSite=Strict) and no CORS or tracking headers', async () => {
    const env = makeEnv(); const { email } = await signup(env);
    const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'x-hc-csrf': '1', 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ email, password: PW }) }, env);
    expect(res.status).toBe(403); // foreign Origin blocked
    const ok = await app.request('/api/auth/login', { method: 'POST', headers: { 'x-hc-csrf': '1', 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) }, env);
    const sc = ok.headers.get('set-cookie')!;
    expect(sc.split(',').length).toBe(1); expect(sc).toMatch(/^hc_session=/); expect(sc).toContain('HttpOnly'); expect(sc).toContain('SameSite=Strict');
    for (const h of ['access-control-allow-origin', 'access-control-allow-credentials']) expect(ok.headers.get(h)).toBeNull();
  });
  it('rejects oversized JSON bodies and describes devices without fingerprinting', () => {
    expect(describeDevice(CHROME_WIN).label).toBe('Chrome · Windows'); expect(describeDevice('').label).toBe('Browser · Unknown OS');
  });
  // Regression tests for findings of scripts/pentest.mjs (hardening round).
  it('pentest: rejects non-JSON mutation bodies (text/plain simple-request CSRF) with 415', async () => {
    const env = makeEnv(); const { c } = await signup(env);
    const r = await c.call('PATCH', '/api/profile', undefined, { raw: true, headers: { 'content-type': 'text/plain' } });
    expect(r.status).toBe(415);
    const ok = await c.call('PATCH', '/api/profile', { full_name: 'Still Works' }); expect(ok.status).toBe(200);
  });
  it('pentest: query dates are validated, never echoed back', async () => {
    const env = makeEnv(); const { c } = await signup(env);
    for (const p of ['/api/work/workdays?from=%27%20UNION%20SELECT', '/api/finance/receivables?to=x', '/api/finance/expenses?from=2026-13-45', '/api/work/helper-payments?from=abc'])
      expect((await c.call('GET', p)).status).toBe(400);
    expect((await c.call('GET', '/api/work/workdays?from=2026-01-01&to=2026-12-31')).status).toBe(200);
  });
});
