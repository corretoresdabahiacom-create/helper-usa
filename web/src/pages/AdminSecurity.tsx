import { useState, type FormEvent } from 'react';
import { get, post } from '../api';
import { fmtDateTime } from '../format';
import { useI18n } from '../i18n';
import { Alert, Badge, ErrorBox, Field, Loading, useAsync } from '../ui';

const sevKind = (s: string) => (s === 'high' || s === 'critical' ? 'bad' : s === 'medium' ? 'warn' : '') as '' | 'ok' | 'warn' | 'bad';

export function AdminAlerts() {
  const { t, lang } = useI18n(); const al = useAsync(() => get('/admin/alerts'), []); const [err, setErr] = useState<unknown>(null);
  return (
    <div className="card stack"><ErrorBox error={err} />{!al.data ? <Loading /> : al.data.alerts.length === 0 ? <p className="muted">{t('admin.noAlerts')}</p> : al.data.alerts.map((a: any) => (
      <div className="list-item" key={a.id}><div className="grow"><b>{a.rule}</b><div className="small muted">{fmtDateTime(a.created_at, lang)}{a.details ? ` · ${a.details}` : ''}</div></div>
        <Badge kind={sevKind(a.severity)}>{a.severity}</Badge>
        {!a.acknowledged_at && <button className="small secondary" onClick={async () => { setErr(null); try { await post(`/admin/alerts/${a.id}/ack`); al.reload(); } catch (x) { setErr(x); } }}>{t('admin.ack')}</button>}</div>))}</div>
  );
}

export function AdminIncidents() {
  const { t, lang } = useI18n(); const inc = useAsync(() => get('/admin/incidents'), []); const [err, setErr] = useState<unknown>(null);
  const [f, setF] = useState({ title: '', severity: 'medium', description: '' }); const [sel, setSel] = useState<any>(null);
  const [u, setU] = useState({ status: '', anpd_required: '', anpd_notified: false, subjects_notified: false, note: '' });
  async function open(e: FormEvent) { e.preventDefault(); setErr(null); try { await post('/admin/incidents', f); setF({ title: '', severity: 'medium', description: '' }); inc.reload(); } catch (x) { setErr(x); } }
  async function view(id: string) { setErr(null); try { setSel(await get(`/admin/incidents/${id}`)); } catch (x) { setErr(x); } }
  async function save(e: FormEvent) { e.preventDefault(); setErr(null); try { await post(`/admin/incidents/${sel.incident.id}/update`, { note: u.note, ...(u.status ? { status: u.status } : {}), ...(u.anpd_required ? { anpd_required: u.anpd_required } : {}), ...(u.anpd_notified ? { anpd_notified: true } : {}), ...(u.subjects_notified ? { subjects_notified: true } : {}) }); setU({ status: '', anpd_required: '', anpd_notified: false, subjects_notified: false, note: '' }); await view(sel.incident.id); inc.reload(); } catch (x) { setErr(x); } }
  return (
    <div className="stack"><Alert kind="warn">{t('admin.incWarn')}</Alert><ErrorBox error={err} />
      <form className="card stack" onSubmit={open}><div className="grid g2">
        <Field label={t('admin.incTitle')} id="it"><input id="it" required minLength={3} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label={t('admin.incSeverity')} id="is"><select id="is" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{['low', 'medium', 'high', 'critical'].map((s) => <option key={s}>{s}</option>)}</select></Field></div>
        <Field label={t('admin.incDesc')} id="id"><textarea id="id" required minLength={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field><div><button>{t('admin.incOpen')}</button></div></form>
      <div className="card">{!inc.data ? <Loading /> : inc.data.incidents.map((i: any) => <div className="list-item" key={i.id}><div className="grow"><b>{i.title}</b><div className="small muted">{fmtDateTime(i.created_at, lang)} · ANPD: {i.anpd_required}{i.anpd_notified_at ? ` ✓ ${fmtDateTime(i.anpd_notified_at, lang)}` : ''}</div></div><Badge kind={sevKind(i.severity)}>{i.severity}</Badge><Badge>{i.status}</Badge><button className="small secondary" onClick={() => view(i.id)}>{t('admin.overview')}</button></div>)}</div>
      {sel && <form className="card stack" onSubmit={save}><h3>{sel.incident.title}</h3>
        {sel.events.map((e: any) => <div className="small" key={e.id}><span className="muted">{fmtDateTime(e.created_at, lang)}</span> · <b>{e.kind}</b> {e.note}</div>)}
        <div className="grid g2"><Field label={t('admin.incStatus')} id="us"><select id="us" value={u.status} onChange={(e) => setU({ ...u, status: e.target.value })}><option value="">—</option>{['triage', 'contained', 'investigating', 'recovered', 'closed'].map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label={t('admin.incAnpd')} id="ua"><select id="ua" value={u.anpd_required} onChange={(e) => setU({ ...u, anpd_required: e.target.value })}><option value="">—</option>{['undetermined', 'yes', 'no'].map((s) => <option key={s}>{s}</option>)}</select></Field></div>
        <label style={{ fontWeight: 400 }}><input type="checkbox" checked={u.anpd_notified} onChange={(e) => setU({ ...u, anpd_notified: e.target.checked })} /> {t('admin.incAnpdNotified')}</label>
        <label style={{ fontWeight: 400 }}><input type="checkbox" checked={u.subjects_notified} onChange={(e) => setU({ ...u, subjects_notified: e.target.checked })} /> {t('admin.incSubjectsNotified')}</label>
        <Field label={t('admin.incNote')} id="un"><textarea id="un" required minLength={3} value={u.note} onChange={(e) => setU({ ...u, note: e.target.value })} /></Field><div><button>{t('admin.incSave')}</button></div></form>}
    </div>
  );
}

export function AdminPrivacy() {
  const { t, lang } = useI18n(); const pr = useAsync(() => get('/admin/privacy-requests'), []); const [err, setErr] = useState<unknown>(null); const [txt, setTxt] = useState<Record<string, string>>({});
  return (
    <div className="card stack"><ErrorBox error={err} />{!pr.data ? <Loading /> : pr.data.requests.length === 0 ? <p className="muted">{t('priv.none')}</p> : pr.data.requests.map((r: any) => (
      <div className="list-item" key={r.id} style={{ alignItems: 'flex-start' }}><div className="grow small"><b>{r.protocol}</b> · {t(`priv.k.${r.kind}`)}<div className="muted">{t('priv.due')} {fmtDateTime(r.due_at, lang)}</div>
        {r.status !== 'completed' && r.status !== 'rejected' && <div className="stack" style={{ marginTop: '.5rem' }}><textarea aria-label={t('priv.response')} placeholder={t('priv.response')} value={txt[r.id] ?? ''} onChange={(e) => setTxt({ ...txt, [r.id]: e.target.value })} />
          <div className="row">{(['in_progress', 'completed', 'rejected'] as const).map((s) => <button key={s} type="button" className="small secondary" onClick={async () => { setErr(null); try { await post(`/admin/privacy-requests/${r.id}`, { status: s, response: txt[r.id] ?? '' }); pr.reload(); } catch (x) { setErr(x); } }}>{t(`priv.status.${s}`)}</button>)}</div></div>}</div>
        <Badge kind={r.status === 'completed' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn'}>{t(`priv.status.${r.status}`)}</Badge></div>))}</div>
  );
}
