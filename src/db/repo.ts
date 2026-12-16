import { db } from './schema';
import type { Category, MonthNote, Recurring, Transaction, TxType } from '../domain/types';
import { defaultCategories, slug } from '../domain/categories';
import { fingerprint } from '../domain/fingerprint';
import { pendingRecurring } from '../domain/recurring';
import { uid } from '../domain/ids';
import { ymOf } from '../domain/dates';

type Listener = () => void;
const listeners = new Set<Listener>();
/** Wird nach jeder Änderung aufgerufen (z. B. für das automatische Backup in den PC-Ordner). */
export function onDataChange(fn: Listener) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { listeners.forEach(fn => { try { fn(); } catch { /* egal */ } }); }

export async function ensureSeed() {
  if ((await db.categories.count()) === 0) await db.categories.bulkPut(defaultCategories());
}

export async function runRecurring(currentYm = ymOf()) {
  const [list, txs] = await Promise.all([db.recurring.toArray(), db.transactions.toArray()]);
  const add = pendingRecurring(list, txs, currentYm);
  if (add.length) { await db.transactions.bulkPut(add); changed(); }
  return add.length;
}

export interface TxInput { date: string; type: TxType; amount: number; category: string; description: string; note?: string }

export async function addTx(i: TxInput): Promise<Transaction> {
  const now = Date.now();
  const t: Transaction = { id: uid('t-'), ...i, description: i.description.trim(), source: 'manual', fingerprint: fingerprint(i), createdAt: now, updatedAt: now };
  await db.transactions.add(t); changed(); return t;
}

export async function updateTx(id: string, i: TxInput) {
  const cur = await db.transactions.get(id); if (!cur) return;
  const next = { ...cur, ...i, description: i.description.trim(), updatedAt: Date.now() };
  next.fingerprint = fingerprint(next);
  await db.transactions.put(next); changed();
}

export async function deleteTx(id: string) {
  const t = await db.transactions.get(id);
  // Gelöschte Buchung aus einer Wiederholung: Monat überspringen, sonst käme sie beim nächsten Start zurück.
  await db.transaction('rw', db.transactions, db.recurring, async () => {
    if (t?.recurringId && t.recurringMonth) {
      const r = await db.recurring.get(t.recurringId);
      if (r && !r.skip.includes(t.recurringMonth)) await db.recurring.put({ ...r, skip: [...r.skip, t.recurringMonth] });
    }
    await db.transactions.delete(id);
  });
  changed();
}

export async function addRecurring(r: Omit<Recurring, 'id' | 'createdAt' | 'skip'>) {
  const rec: Recurring = { ...r, id: uid('r-'), skip: [], createdAt: Date.now() };
  await db.recurring.add(rec);
  await runRecurring();
  changed();
  return rec;
}
export async function updateRecurring(id: string, patch: Partial<Recurring>) {
  const r = await db.recurring.get(id); if (!r) return;
  await db.recurring.put({ ...r, ...patch }); changed();
}
/** Entfernt nur die Vorlage. Bereits gebuchte Monate bleiben erhalten. */
export async function deleteRecurring(id: string) { await db.recurring.delete(id); changed(); }

export async function saveNote(month: string, text: string) {
  const n: MonthNote = { month, text, updatedAt: Date.now() };
  if (!text.trim()) await db.monthNotes.delete(month); else await db.monthNotes.put(n);
  changed();
}

export async function saveCategory(c: Category, oldName?: string) {
  await db.transaction('rw', db.categories, db.transactions, db.recurring, async () => {
    await db.categories.put(c);
    if (oldName && oldName !== c.name) {
      await db.transactions.where('category').equals(oldName).modify(t => { if (t.type === c.type) t.category = c.name; });
      await db.recurring.toCollection().modify(r => { if (r.type === c.type && r.category === oldName) r.category = c.name; });
    }
  });
  changed();
}
export async function addCategory(type: TxType, name: string) {
  const max = (await db.categories.toArray()).reduce((m, c) => Math.max(m, c.order), 0);
  const c: Category = { id: `cat-${type}-${slug(name)}-${Date.now().toString(36)}`, type, name: name.trim(), keywords: '', order: max + 1 };
  await db.categories.add(c); changed(); return c;
}
/** Sorgt dafür, dass importierte Kategorien lokal existieren. */
export async function ensureCategories(pairs: Array<{ type: TxType; name: string }>) {
  const have = await db.categories.toArray();
  let order = have.reduce((m, c) => Math.max(m, c.order), 0);
  const add: Category[] = [];
  for (const p of pairs) {
    if (!p.name || have.some(c => c.type === p.type && c.name === p.name) || add.some(c => c.type === p.type && c.name === p.name)) continue;
    add.push({ id: `cat-${p.type}-${slug(p.name)}`, type: p.type, name: p.name, keywords: '', order: ++order });
  }
  if (add.length) await db.categories.bulkPut(add);
}

export async function getSetting<T>(key: string): Promise<T | undefined> { return (await db.settings.get(key))?.value as T | undefined; }
export async function setSetting(key: string, value: unknown) { await db.settings.put({ key, value }); }

export { changed as notifyChanged };
