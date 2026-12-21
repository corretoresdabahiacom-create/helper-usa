import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { download, get, post } from '../api';
import { PRIVACY_KINDS } from '../dict.sec';
import { fmtDateTime } from '../format';
import { useI18n } from '../i18n';
import { Alert, Badge, ErrorBox, Field, Loading, useAsync } from '../ui';

/** Recent security events for the signed-in account (sign-ins, new devices, password and 2FA changes). */
export function SecurityEvents() {
  const { t, lang } = useI18n(); const ev = useAsync(() => get('/auth/security-events'), []);
  return (
    <div className="card stack"><h2>{t('sec.events')}</h2>
      {!ev.data ? <Loading /> : ev.data.events.length === 0 ? <p className="muted">{t('sec.noEvents')}</p> : ev.data.events.slice(0, 15).map((e: any, i: number) => {
        const k = `ev.${e.action}`; const label = t(k); return <div className="list-item" key={i}><div className="grow small">{label === k ? e.action : label}</div><span className="muted small nowrap">{fmtDateTime(e.created_at, lang)}</span></div>;
      })}
    </div>
  );
}

/** Rights requests (LGPD art. 18 / similar): protocol + deadline, plus the history of what was accepted and the data export. */
export function PrivacyCenter() {
  const { t, lang } = useI18n(); const reqs = useAsync(() => get('/privacy/requests'), []); const cons = useAsync(() => get('/privacy/consents'), []);
  const [kind, setKind] = useState<string>('access'); const [details, setDetails] = useState(''); const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<unknown>(null);
  const [ans, setAns] = useState<Record<string, { status: string; response: string }>>({});
  async function send(e: FormEvent) { e.preventDefault(); setErr(null); setMsg(null); try { const r = await post('/privacy/requests', { kind, details: details || undefined }); setMsg(t('priv.created', { p: r.protocol })); setDetails(''); reqs.reload(); } catch (x) { setErr(x); } }
  async function respond(id: string) { const a = ans[id]; if (!a?.response) return; setErr(null); try { await post(`/privacy/requests/${id}/respond`, { status: a.status || 'completed', response: a.response }); reqs.reload(); } catch (x) { setErr(x); } }
  return (
    <div className="card stack"><h2>{t('priv.title')}</h2><p className="small">{t('priv.intro')}</p>
      {msg && <Alert kind="ok">{msg}</Alert>}<ErrorBox error={err} />
      <form className="stack" onSubmit={send}>
        <div className="grid g2"><Field label={t('priv.kind')} id="pk"><select id="pk" value={kind} onChange={(e) => setKind(e.target.value)}>{PRIVACY_KINDS.map((k) => <option key={k} value={k}>{t(`priv.k.${k}`)}</option>)}</select></Field>
          <Field label={t('priv.details')} id="pd"><textarea id="pd" maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} /></Field></div>
        <div><button>{t('priv.send')}</button></div></form>
      {reqs.data?.requests.length > 0 && <Alert>{t('priv.controllerNote')}</Alert>}
      {!reqs.data ? <Loading /> : reqs.data.requests.length === 0 ? <p className="muted">{t('priv.none')}</p> : reqs.data.requests.map((r: any) => (
        <div className="list-item" key={r.id} style={{ alignItems: 'flex-start' }}><div className="grow small">
          <b>{r.requester_type === 'helper' ? t('priv.helperReq', { n: r.helper_name ?? '' }) : t(`priv.k.${r.kind}`)}</b>{r.requester_type === 'helper' && <> · {t(`priv.k.${r.kind}`)}</>}
          <div className="muted">{t('priv.protocol')} {r.protocol} · {t('priv.due')} {fmtDateTime(r.due_at, lang)}</div>
          {r.details && <div>{r.details}</div>}{r.response && <div className="muted">→ {r.response}</div>}
          {r.requester_type === 'helper' && r.status !== 'completed' && r.status !== 'rejected' && <div className="stack" style={{ marginTop: '.5rem' }}>
            <select aria-label={t('priv.answerAs')} value={ans[r.id]?.status ?? 'completed'} onChange={(e) => setAns({ ...ans, [r.id]: { response: ans[r.id]?.response ?? '', status: e.target.value } })}>{(['in_progress', 'completed', 'rejected'] as const).map((s) => <option key={s} value={s}>{t(`priv.status.${s}`)}</option>)}</select>
            <textarea aria-label={t('priv.response')} placeholder={t('priv.response')} maxLength={2000} value={ans[r.id]?.response ?? ''} onChange={(e) => setAns({ ...ans, [r.id]: { status: ans[r.id]?.status ?? 'completed', response: e.target.value } })} />
            <div><button type="button" className="small secondary" onClick={() => respond(r.id)}>{t('priv.respond')}</button></div></div>}
        </div><Badge kind={r.status === 'completed' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn'}>{t(`priv.status.${r.status}`)}</Badge></div>))}
      <h3>{t('priv.consents')}</h3>
      {!cons.data ? <Loading /> : cons.data.consents.length === 0 ? <p className="muted">{t('priv.consentNone')}</p> : cons.data.consents.filter((c: any) => !c.helper_id).map((c: any, i: number) => <div className="small" key={i}>{t('priv.consentRow', { k: t(`legal.${c.kind}`) === `legal.${c.kind}` ? c.kind : t(`legal.${c.kind}`), v: c.doc_version ?? '—' })} · <span className="muted">{c.status} · {fmtDateTime(c.created_at, lang)}</span></div>)}
      <p className="small">{t('priv.exportNote')}</p>
      <div className="row"><button type="button" className="secondary" onClick={() => download('/account/export', 'helper-connect-export.json').catch(setErr)}>{t('set.export')}</button>
        <Link className="btn secondary" to="/legal/rights">{t('legal.rights')}</Link><Link className="btn secondary" to="/legal/cookies">{t('legal.cookies')}</Link></div>
    </div>
  );
}
