import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db/schema';
import { deleteRecurring, updateRecurring } from '../db/repo';
import { everyLabel } from '../domain/recurring';
import { eur, num, parseCents } from '../domain/money';
import { ymAdd, ymOf } from '../domain/dates';
import { TYPE_LABEL, type Recurring } from '../domain/types';

const fmtYm = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;

export function RecurringView({ onNew, toast }: { onNew: () => void; toast: (s: string) => void }) {
  const list = useLiveQuery(() => db.recurring.toArray(), []) ?? [];
  const now = ymOf();
  const active = list.filter(r => !r.end || r.end >= now);
  const monthly = (type: Recurring['type']) => active.filter(r => r.type === type).reduce((s, r) => s + r.amount / (r.every || 1), 0);
  const sorted = [...list].sort((a, b) => ({ in: 0, save: 2, out: 1 }[a.type] - { in: 0, save: 2, out: 1 }[b.type]) || a.day - b.day);
  return (
    <div className="stack">
      <div className="tiles">
        <div className="tile"><div className="lbl">Fixe Einnahmen</div><div className="val pos">{eur(Math.round(monthly('in')))}</div><div className="s">pro Monat</div></div>
        <div className="tile"><div className="lbl">Fixkosten</div><div className="val neg">{eur(Math.round(monthly('out')))}</div><div className="s">pro Monat (Quartal/Jahr anteilig)</div></div>
        <div className="tile"><div className="lbl">Festes Sparen</div><div className="val sv">{eur(Math.round(monthly('save')))}</div><div className="s">pro Monat</div></div>
        <div className="tile"><div className="lbl">Bleibt für Variables</div><div className="val">{eur(Math.round(monthly('in') - monthly('out') - monthly('save')))}</div><div className="s">Lebensmittel, Freizeit …</div></div>
      </div>
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Regelmäßige Buchungen</h2><button className="btn small primary" onClick={onNew}>+ Neu</button></div>
        <p className="sub" style={{ marginTop: 8 }}>Werden beim Öffnen der App für jeden fälligen Monat automatisch gebucht. Ein geänderter Betrag gilt ab dem nächsten neuen Monat.</p>
        {sorted.length === 0 && <div className="empty">Noch keine. Lege z. B. Gehalt, Miete und Raten an.</div>}
        {sorted.map(r => <RecRow key={r.id} r={r} now={now} toast={toast} />)}
      </div>
    </div>
  );
}

function RecRow({ r, now, toast }: { r: Recurring; now: string; toast: (s: string) => void }) {
  const [val, setVal] = useState(num(r.amount));
  const [ask, setAsk] = useState(false);
  const ended = !!r.end && r.end < now;
  return (
    <div className="list-rec" style={{ opacity: ended ? 0.55 : 1 }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{r.description}</div>
        <div className="sub" style={{ margin: 0 }}>{TYPE_LABEL[r.type]} · {r.category} · {everyLabel(r.every)} am {r.day}. · ab {fmtYm(r.start)}{r.end ? ` bis ${fmtYm(r.end)}` : ''}{ended ? ' · beendet' : ''}</div>
      </div>
      <input className="input" inputMode="decimal" value={val} aria-label={`Betrag ${r.description}`} onChange={e => setVal(e.target.value)}
        onBlur={async () => { const c = parseCents(val); if (c > 0 && c !== r.amount) { await updateRecurring(r.id, { amount: c }); toast('Betrag geändert (ab nächstem Monat)'); } else setVal(num(r.amount)); }} />
      <div className="acts">
        {!ended && <button className="btn small" onClick={async () => { await updateRecurring(r.id, { end: now }); toast('Endet nach diesem Monat'); }}>Nach diesem Monat beenden</button>}
        {ended && <button className="btn small" onClick={() => updateRecurring(r.id, { end: undefined })}>Wieder aktivieren</button>}
        {ask
          ? <><button className="btn small dangerfill" onClick={async () => { await deleteRecurring(r.id); toast('Vorlage entfernt, bisherige Buchungen bleiben'); }}>Wirklich entfernen</button><button className="btn small" onClick={() => setAsk(false)}>Abbrechen</button></>
          : <button className="btn small danger" onClick={() => setAsk(true)}>Entfernen</button>}
        {r.end && r.end >= now && <span className="sub" style={{ margin: 0, alignSelf: 'center' }}>noch {monthsLeft(now, r.end)} Monat(e)</span>}
      </div>
    </div>
  );
}
function monthsLeft(a: string, b: string) { let n = 0, x = a; while (x <= b && n < 600) { n++; x = ymAdd(x, 1); } return n; }
