import type { Transaction, TxType } from './types';
import { daysBetween } from './dates';

export function normText(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Fingerabdruck einer Buchung: gleiches Datum + Art + Betrag + Text = gleiche Buchung. */
export function fingerprint(t: { date: string; type: TxType; amount: number; description: string }): string {
  return `${t.date}|${t.type}|${t.amount}|${normText(t.description)}`;
}

export type DupStatus = 'new' | 'duplicate' | 'similar';

/**
 * Duplikaterkennung für den Import.
 * - duplicate: gleiche ID oder gleicher Fingerabdruck (sicher doppelt)
 * - similar: gleicher Betrag + Art, Datum ±3 Tage, Text ähnlich (vielleicht doppelt)
 */
export function classify(
  incoming: Pick<Transaction, 'id' | 'date' | 'type' | 'amount' | 'description'>,
  existing: Transaction[],
  index?: { ids: Set<string>; fps: Set<string> }
): { status: DupStatus; match?: Transaction } {
  const idx = index ?? { ids: new Set(existing.map(e => e.id)), fps: new Set(existing.map(e => e.fingerprint)) };
  if (idx.ids.has(incoming.id)) return { status: 'duplicate', match: existing.find(e => e.id === incoming.id) };
  const fp = fingerprint(incoming);
  if (idx.fps.has(fp)) return { status: 'duplicate', match: existing.find(e => e.fingerprint === fp) };
  const a = normText(incoming.description);
  const match = existing.find(e =>
    e.type === incoming.type && e.amount === incoming.amount && Math.abs(daysBetween(e.date, incoming.date)) <= 3 &&
    similar(a, normText(e.description)));
  return match ? { status: 'similar', match } : { status: 'new' };
}

function similar(a: string, b: string): boolean {
  if (!a || !b) return a === b;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const wa = new Set(a.split(' ')), wb = new Set(b.split(' '));
  let common = 0; wa.forEach(w => { if (wb.has(w)) common++; });
  return common / Math.max(wa.size, wb.size) >= 0.5;
}
