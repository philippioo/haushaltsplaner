import { useState } from 'react';
import type { ImportPlan } from '../import/types';
import { applyPlan, replaceWithBackup } from '../import/apply';
import { eur } from '../domain/money';
import { fmtDate } from '../domain/dates';
import { Sheet } from './common';

const LABEL = { new: 'Neu', duplicate: 'Doppelt', similar: 'Ähnlich' } as const;

export function ImportSheet({ plan: initial, onClose, onDone }: { plan: ImportPlan; onClose: () => void; onDone: (msg: string) => void }) {
  const [plan, setPlan] = useState(initial);
  const [takeNotes, setTakeNotes] = useState(true);
  const [takeRec, setTakeRec] = useState(true);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const counts = { new: 0, duplicate: 0, similar: 0 };
  plan.candidates.forEach(c => counts[c.status]++);
  const selected = plan.candidates.filter(c => c.selected).length;
  const toggle = (i: number) => setPlan(p => ({ ...p, candidates: p.candidates.map((c, j) => (j === i ? { ...c, selected: !c.selected } : c)) }));
  const setAll = (fn: (s: string) => boolean) => setPlan(p => ({ ...p, candidates: p.candidates.map(c => ({ ...c, selected: fn(c.status) })) }));
  const sorted = plan.candidates.map((c, i) => ({ c, i })).sort((a, b) => (a.c.tx.date < b.c.tx.date ? -1 : 1));

  async function go() {
    setBusy(true);
    try {
      const r = await applyPlan(plan, { takeNotes, takeRecurring: takeRec });
      onDone(`${r.added} Buchung(en) übernommen${r.skipped ? `, ${r.skipped} übersprungen` : ''}${r.recurring ? `, ${r.recurring} Wiederholung(en)` : ''}`);
    } finally { setBusy(false); }
  }

  return (
    <Sheet title="Import prüfen" onClose={onClose}>
      <div className="stack">
        <div className="panel" style={{ padding: 12 }}>
          <div style={{ fontWeight: 600 }}>{plan.label}</div>
          <div className="sub" style={{ margin: 0 }}>{plan.fileName} · {plan.source === 'embedded' ? 'eingebettete Daten (exakt)' : plan.source === 'text' ? 'aus dem Text gelesen' : plan.source === 'csv' ? 'CSV' : 'Backup-Datei'}</div>
          <div className="row" style={{ marginTop: 8, gap: 6 }}>
            <span className="badge new">{counts.new} neu</span><span className="badge duplicate">{counts.duplicate} doppelt</span><span className="badge similar">{counts.similar} ähnlich</span>
          </div>
        </div>
        {plan.alreadyImported && <div className="banner">Genau diese Datei wurde schon einmal importiert. Doppelte Buchungen sind unten abgewählt.</div>}
        {plan.warnings.map(w => <div key={w} className="banner">{w}</div>)}
        <div className="row">
          <button className="btn small" onClick={() => setAll(s => s === 'new')}>Nur neue</button>
          <button className="btn small" onClick={() => setAll(s => s !== 'duplicate')}>Neue + ähnliche</button>
          <button className="btn small" onClick={() => setAll(() => false)}>Keine</button>
        </div>
        <div className="panel" style={{ padding: '4px 12px', maxHeight: '42vh', overflow: 'auto' }}>
          {sorted.length === 0 && <div className="empty">Keine Buchungen in der Datei.</div>}
          {sorted.map(({ c, i }) => (
            <label key={i} className="cand">
              <input type="checkbox" checked={c.selected} onChange={() => toggle(i)} />
              <span style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.tx.description}</div>
                <div className="sub" style={{ margin: 0 }}>{fmtDate(c.tx.date)} · {c.tx.category} · <span className={'badge ' + c.status}>{LABEL[c.status]}</span>
                  {c.match && c.status === 'similar' && <> wie „{c.match.description}“ am {fmtDate(c.match.date)}</>}</div>
              </span>
              <span className={'num ' + (c.tx.type === 'in' ? 'pos' : c.tx.type === 'save' ? 'sv' : 'neg')}>{c.tx.type === 'in' ? '+' : '−'}{eur(c.tx.amount)}</span>
            </label>
          ))}
        </div>
        {plan.monthNotes.length > 0 && <label className="check"><input type="checkbox" checked={takeNotes} onChange={e => setTakeNotes(e.target.checked)} /> {plan.monthNotes.length} Monatsnotiz(en) übernehmen (werden ergänzt, nicht überschrieben)</label>}
        {plan.recurring.length > 0 && <label className="check"><input type="checkbox" checked={takeRec} onChange={e => setTakeRec(e.target.checked)} /> {plan.recurring.length} regelmäßige Buchung(en) übernehmen (nur fehlende)</label>}
        <button className="btn primary block" disabled={busy || (selected === 0 && !(takeRec && plan.recurring.length))} onClick={go}>{selected} Buchung(en) übernehmen</button>
        {plan.kind === 'backup-json' && (
          <div className="panel" style={{ padding: 12 }}>
            <div style={{ fontWeight: 600 }}>Alles ersetzen</div>
            <p className="sub" style={{ margin: '2px 0 8px' }}>Löscht alle Daten auf diesem Gerät und übernimmt das Backup 1:1 ({plan.transactions.length} Buchungen). Richtig, wenn dieses Gerät genau den Stand des anderen Geräts bekommen soll.</p>
            {confirmReplace
              ? <div className="row"><button className="btn dangerfill" disabled={busy} onClick={async () => { setBusy(true); await replaceWithBackup(plan); onDone('Daten durch das Backup ersetzt'); }}>Ja, alles ersetzen</button><button className="btn" onClick={() => setConfirmReplace(false)}>Abbrechen</button></div>
              : <button className="btn danger" onClick={() => setConfirmReplace(true)}>Alles ersetzen …</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}
