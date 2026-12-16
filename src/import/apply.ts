import { db } from '../db/schema';
import { ensureCategories, notifyChanged, runRecurring } from '../db/repo';
import { uid } from '../domain/ids';
import type { ImportPlan } from './types';
import type { Transaction } from '../domain/types';

export interface ApplyResult { added: number; skipped: number; notes: number; recurring: number }

/** Übernimmt die ausgewählten Buchungen (Zusammenführen). Nichts Bestehendes wird überschrieben. */
export async function applyPlan(plan: ImportPlan, opts: { takeNotes: boolean; takeRecurring: boolean }): Promise<ApplyResult> {
  const chosen = plan.candidates.filter(c => c.selected);
  const now = Date.now();
  let notes = 0, recurring = 0;
  await db.transaction('rw', [db.transactions, db.categories, db.monthNotes, db.recurring, db.imports], async () => {
    await ensureCategories([...plan.categories.map(c => ({ type: c.type, name: c.name })), ...chosen.map(c => ({ type: c.tx.type, name: c.tx.category }))]);
    const ids = new Set((await db.transactions.toCollection().primaryKeys()) as string[]);
    const rows: Transaction[] = chosen.map(c => {
      const id = ids.has(c.tx.id) || c.tx.id.startsWith('txt-') || c.tx.id.startsWith('csv-') ? uid('t-') : c.tx.id;
      return { ...c.tx, id, source: c.tx.source === 'migration' ? 'migration' : c.tx.source === 'recurring' ? 'recurring' : 'import', updatedAt: now };
    });
    await db.transactions.bulkPut(rows);
    if (opts.takeNotes) {
      for (const n of plan.monthNotes) {
        const cur = await db.monthNotes.get(n.month);
        if (!cur) { await db.monthNotes.put(n); notes++; }
        else if (!cur.text.includes(n.text.trim())) { await db.monthNotes.put({ ...cur, text: cur.text.trim() + '\n\n' + n.text.trim(), updatedAt: now }); notes++; }
      }
    }
    if (opts.takeRecurring && plan.recurring.length) {
      for (const r of plan.recurring) if (!(await db.recurring.get(r.id))) { await db.recurring.put(r); recurring++; }
    }
    await db.imports.put({ id: uid('imp-'), hash: plan.hash, fileName: plan.fileName, kind: plan.kind, importedAt: now, added: rows.length, skipped: plan.candidates.length - rows.length });
  });
  await runRecurring();
  notifyChanged();
  return { added: chosen.length, skipped: plan.candidates.length - chosen.length, notes, recurring };
}

/** Komplett ersetzen: alle lokalen Daten löschen und das Backup einspielen (für „Handy → Mac“). */
export async function replaceWithBackup(plan: ImportPlan) {
  if (plan.kind !== 'backup-json') throw new Error('Nur mit einem Backup möglich');
  await db.transaction('rw', [db.transactions, db.categories, db.monthNotes, db.recurring, db.imports], async () => {
    await Promise.all([db.transactions.clear(), db.categories.clear(), db.monthNotes.clear(), db.recurring.clear()]);
    await db.transactions.bulkPut(plan.transactions);
    await db.categories.bulkPut(plan.categories);
    await db.monthNotes.bulkPut(plan.monthNotes);
    await db.recurring.bulkPut(plan.recurring);
    await db.imports.put({ id: uid('imp-'), hash: plan.hash, fileName: plan.fileName, kind: plan.kind, importedAt: Date.now(), added: plan.transactions.length, skipped: 0 });
  });
  notifyChanged();
}
