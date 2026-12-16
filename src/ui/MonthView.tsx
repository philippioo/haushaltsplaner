import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/schema';
import { saveNote } from '../db/repo';
import { byCategory, totals } from '../domain/summary';
import { eur } from '../domain/money';
import { fmtDate, monthRange, todayISO, ymAdd, ymLabel, ymOf } from '../domain/dates';
import type { Transaction } from '../domain/types';
import { Icon } from './common';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export function MonthView({ ym, setYm, onEdit, onReport }: { ym: string; setYm: (s: string) => void; onEdit: (t: Transaction) => void; onReport: () => void }) {
  const { from, to } = monthRange(ym);
  const txs = useLiveQuery(() => db.transactions.where('date').between(from, to, true, true).toArray(), [from, to]) ?? [];
  const note = useLiveQuery(() => db.monthNotes.get(ym), [ym]);
  const [noteText, setNoteText] = useState('');
  useEffect(() => { setNoteText(note?.text ?? ''); }, [note?.text, ym]);

  const s = totals(txs);
  const cats = byCategory(txs);
  const max = Math.max(1, ...cats.map(c => c.amount));
  const sorted = [...txs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
  const days: Array<[string, Transaction[]]> = [];
  for (const t of sorted) { const last = days[days.length - 1]; if (last && last[0] === t.date) last[1].push(t); else days.push([t.date, [t]]); }
  const isCurrent = ym === ymOf();

  return (
    <div className="stack">
      <div className="monthbar">
        <button className="iconbtn" onClick={() => setYm(ymAdd(ym, -1))} aria-label="Vorheriger Monat"><Icon name="left" /></button>
        <h2>{ymLabel(ym)}</h2>
        <button className="iconbtn" onClick={() => setYm(ymAdd(ym, 1))} aria-label="Nächster Monat"><Icon name="right" /></button>
      </div>
      {!isCurrent && <button className="btn small" style={{ alignSelf: 'center' }} onClick={() => setYm(ymOf())}>Zum aktuellen Monat</button>}

      <div className="tiles three">
        <div className="tile hero">
          <div className="lbl">{s.free >= 0 ? 'Frei verfügbar' : 'Minus'}</div>
          <div className="val">{s.free >= 0 ? '+' : '−'}{eur(Math.abs(s.free))}</div>
          <div className="s">Einnahmen − Ausgaben − Sparen</div>
        </div>
        <div className="tile"><div className="lbl">Einnahmen</div><div className="val pos">{eur(s.income)}</div></div>
        <div className="tile"><div className="lbl">Ausgaben</div><div className="val neg">{eur(s.expense)}</div><div className="s">davon fix {eur(s.fixed)}</div></div>
        <div className="tile"><div className="lbl">Sparen</div><div className="val sv">{eur(s.saving)}</div><div className="s">Sparquote {s.rate === null ? '–' : Math.round(s.rate * 100) + ' %'}</div></div>
      </div>

      <div className="panel">
        <h2>Wohin das Geld geht</h2>
        {cats.length === 0 ? <div className="empty">Noch keine Ausgaben in diesem Monat.</div> : (
          <div className="bars">
            {cats.map(c => (
              <FragmentRow key={c.type + c.category} name={c.category} save={c.type === 'save'} pct={c.amount / max} amount={c.amount} />
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <h2 style={{ margin: 0 }}>Buchungen <span className="muted" style={{ fontWeight: 400 }}>({txs.length})</span></h2>
          <button className="btn small" onClick={onReport}>PDF dieses Monats</button>
        </div>
        {days.length === 0 && <div className="empty">Keine Buchungen. Tippe auf + für die erste.</div>}
        {days.map(([d, list]) => (
          <div key={d}>
            <div className="daygroup">{WD[new Date(d + 'T12:00:00').getDay()]}, {fmtDate(d)}{d === todayISO() ? ' · heute' : ''}</div>
            {list.map(t => (
              <button key={t.id} className="tx" onClick={() => onEdit(t)}>
                <span className={'ic ' + t.type} aria-hidden="true">{t.type === 'in' ? '+' : t.type === 'save' ? '→' : '−'}</span>
                <span style={{ minWidth: 0 }}>
                  <div className="d1">{t.description}</div>
                  <div className="d2">{t.category}{t.recurringId ? ' · regelmäßig' : ''}{t.note ? ' · ' + t.note : ''}</div>
                </span>
                <span className={'amt ' + (t.type === 'in' ? 'pos' : t.type === 'save' ? 'sv' : 'neg')}>{t.type === 'in' ? '+' : '−'}{eur(t.amount)}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Notizen zum Monat</h2>
        <p className="sub">Erscheinen im PDF-Bericht.</p>
        <textarea className="input" value={noteText} onChange={e => setNoteText(e.target.value)} onBlur={() => { if (noteText !== (note?.text ?? '')) saveNote(ym, noteText); }}
          placeholder="z. B. Weihnachtsgeschenke, Autoversicherung fällig …" aria-label="Notizen zum Monat" />
      </div>
    </div>
  );
}

function FragmentRow({ name, save, pct, amount }: { name: string; save: boolean; pct: number; amount: number }) {
  return (<>
    <div className="nm" title={name}>{name}{save && <span className="sv" style={{ fontSize: 11 }}> · Sparen</span>}</div>
    <div className="track"><div className={'fill' + (save ? ' sv' : '')} style={{ width: `${Math.max(2, pct * 100)}%` }} /></div>
    <div className="num" style={{ fontSize: 13 }}>{eur(amount)}</div>
  </>);
}
