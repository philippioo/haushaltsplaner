import type { Recurring, Transaction } from './types';
import { lastDay, pad, ymAdd } from './dates';
import { fingerprint, normText } from './fingerprint';

/** Alle Monate, in denen eine Wiederholung bis „bis“ (einschließlich) fällig ist. */
export function dueMonths(r: Recurring, until: string): string[] {
  const out: string[] = [];
  const stop = r.end && r.end < until ? r.end : until;
  let ym = r.start, guard = 0;
  while (ym <= stop && guard++ < 1200) {
    if (!r.skip.includes(ym)) out.push(ym);
    ym = ymAdd(ym, r.every || 1);
  }
  return out;
}

export function recurringDate(ym: string, day: number): string {
  return `${ym}-${pad(Math.min(day, lastDay(ym)))}`;
}

/**
 * Erzeugt fehlende Buchungen aus regelmäßigen Posten bis zum aktuellen Monat.
 * Bereits vorhandene (gleiche Wiederholung + Monat oder gleicher Text im Monat) werden übersprungen,
 * damit importierte Buchungen von einem anderen Gerät nicht doppelt entstehen.
 */
export function pendingRecurring(list: Recurring[], existing: Transaction[], currentYm: string, now = Date.now()): Transaction[] {
  const have = new Set<string>();
  for (const t of existing) {
    if (t.recurringId) have.add(`${t.recurringId}|${t.recurringMonth ?? t.date.slice(0, 7)}`);
    have.add(`m|${t.type}|${normText(t.description)}|${t.date.slice(0, 7)}`);
  }
  const out: Transaction[] = [];
  for (const r of list) {
    for (const ym of dueMonths(r, currentYm)) {
      if (have.has(`${r.id}|${ym}`) || have.has(`m|${r.type}|${normText(r.description)}|${ym}`)) continue;
      const date = recurringDate(ym, r.day);
      const t: Transaction = {
        id: `rec-${r.id}-${ym}`, date, type: r.type, amount: r.amount, category: r.category, description: r.description,
        recurringId: r.id, recurringMonth: ym, source: 'recurring',
        fingerprint: fingerprint({ date, type: r.type, amount: r.amount, description: r.description }), createdAt: now, updatedAt: now
      };
      out.push(t);
      have.add(`${r.id}|${ym}`);
    }
  }
  return out;
}

export function everyLabel(n: number): string {
  return n === 1 ? 'jeden Monat' : n === 12 ? 'jährlich' : `alle ${n} Monate`;
}
