import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { addRecurring, addTx, deleteTx, updateTx } from '../db/repo';
import type { Transaction, TxType } from '../domain/types';
import { FALLBACK, guessCategory } from '../domain/categories';
import { parseCents, num } from '../domain/money';
import { todayISO } from '../domain/dates';
import { Sheet, TypeSeg } from './common';

export function TxSheet({ tx, defaultDate, onClose, toast }: { tx?: Transaction; defaultDate?: string; onClose: () => void; toast: (s: string) => void }) {
  const cats = useLiveQuery(() => db.categories.orderBy('order').toArray(), []) ?? [];
  const [type, setType] = useState<TxType>(tx?.type ?? 'out');
  const [amount, setAmount] = useState(tx ? num(tx.amount) : '');
  const [desc, setDesc] = useState(tx?.description ?? '');
  const [cat, setCat] = useState(tx?.category ?? '');
  const [catTouched, setCatTouched] = useState(!!tx);
  const [date, setDate] = useState(tx?.date ?? defaultDate ?? todayISO());
  const [note, setNote] = useState(tx?.note ?? '');
  const [repeat, setRepeat] = useState(false);
  const [every, setEvery] = useState<1 | 3 | 6 | 12>(1);
  const [end, setEnd] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState('');

  const options = useMemo(() => cats.filter(c => c.type === type && !c.archived), [cats, type]);
  const guessed = guessCategory(type, desc, cats);
  const category = catTouched && options.some(o => o.name === cat) ? cat : (catTouched && tx && cat ? cat : guessed);

  async function save() {
    const cents = parseCents(amount);
    if (!(cents > 0)) { setErr('Bitte einen Betrag eingeben, z. B. 12,50'); return; }
    if (!desc.trim()) { setErr('Bitte kurz beschreiben, wofür.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setErr('Bitte ein Datum wählen.'); return; }
    const input = { date, type, amount: cents, category: category || FALLBACK[type], description: desc, note: note.trim() || undefined };
    if (tx) { await updateTx(tx.id, input); toast('Buchung geändert'); }
    else if (repeat) {
      await addRecurring({ type, amount: cents, category: input.category, description: desc.trim(), day: Number(date.slice(8, 10)), every, start: date.slice(0, 7), end: end || undefined });
      toast('Regelmäßige Buchung angelegt');
    } else { await addTx(input); toast('Buchung gespeichert'); }
    onClose();
  }

  return (
    <Sheet title={tx ? 'Buchung bearbeiten' : 'Neue Buchung'} onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); save(); }}>
        <TypeSeg value={type} onChange={t => { setType(t); setCatTouched(false); }} />
        <label className="field">Betrag in €
          <input className="input amount-input" inputMode="decimal" placeholder="0,00" value={amount} onChange={e => { setAmount(e.target.value); setErr(''); }} autoFocus={!tx} aria-label="Betrag in Euro" />
        </label>
        <label className="field">Beschreibung
          <input className="input" placeholder="z. B. REWE Wocheneinkauf" value={desc} onChange={e => { setDesc(e.target.value); setErr(''); }} />
        </label>
        <div className="grid2">
          <label className="field">Kategorie
            <select className="input" value={category} onChange={e => { setCat(e.target.value); setCatTouched(true); }}>
              {!options.some(o => o.name === category) && <option value={category}>{category}</option>}
              {options.map(o => <option key={o.id} value={o.name}>{o.name}</option>)}
            </select>
          </label>
          <label className="field">Datum
            <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </label>
        </div>
        {!catTouched && desc.trim() && <div className="sub" style={{ margin: 0 }}>Kategorie automatisch erkannt: {guessed}</div>}
        <label className="field">Notiz (optional)
          <input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="erscheint auch im PDF" />
        </label>
        {!tx && (
          <div className="panel" style={{ padding: 12 }}>
            <label className="check"><input type="checkbox" checked={repeat} onChange={e => setRepeat(e.target.checked)} /> Regelmäßig wiederholen (Gehalt, Miete, Raten …)</label>
            {repeat && (
              <div className="grid2" style={{ marginTop: 10 }}>
                <label className="field">Rhythmus
                  <select className="input" value={every} onChange={e => setEvery(Number(e.target.value) as 1 | 3 | 6 | 12)}>
                    <option value={1}>jeden Monat</option><option value={3}>alle 3 Monate</option><option value={6}>alle 6 Monate</option><option value={12}>jährlich</option>
                  </select>
                </label>
                <label className="field">Bis einschließlich
                  <input className="input" type="month" value={end} onChange={e => setEnd(e.target.value)} />
                </label>
              </div>
            )}
          </div>
        )}
        {err && <div className="banner" role="alert">{err}</div>}
        <button className="btn primary block" type="submit">{tx ? 'Änderung speichern' : 'Speichern'}</button>
        {tx && (confirmDel
          ? <div className="row"><button type="button" className="btn dangerfill" onClick={async () => { await deleteTx(tx.id); toast('Buchung gelöscht'); onClose(); }}>Wirklich löschen</button><button type="button" className="btn" onClick={() => setConfirmDel(false)}>Abbrechen</button></div>
          : <button type="button" className="btn danger block" onClick={() => setConfirmDel(true)}>Buchung löschen</button>)}
        {tx?.recurringId && <div className="sub">Diese Buchung stammt aus einer Wiederholung. Änderungen gelten nur für diesen Monat. Den Betrag für künftige Monate änderst du unter „Fix“.</div>}
      </form>
    </Sheet>
  );
}
