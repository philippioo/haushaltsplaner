import type { Transaction, TxType } from './types';

export interface Totals { income: number; expense: number; saving: number; free: number; fixed: number; rate: number | null }

/** Frei verfügbar = Einnahmen − Ausgaben − Sparen (wie im bisherigen Haushaltsplan). */
export function totals(txs: Transaction[]): Totals {
  let income = 0, expense = 0, saving = 0, fixed = 0;
  for (const t of txs) {
    if (t.type === 'in') income += t.amount;
    else if (t.type === 'save') saving += t.amount;
    else { expense += t.amount; if (t.recurringId) fixed += t.amount; }
  }
  return { income, expense, saving, fixed, free: income - expense - saving, rate: income > 0 ? saving / income : null };
}

export function byCategory(txs: Transaction[], types: TxType[] = ['out', 'save']): Array<{ category: string; type: TxType; amount: number }> {
  const m = new Map<string, { category: string; type: TxType; amount: number }>();
  for (const t of txs) {
    if (!types.includes(t.type)) continue;
    const k = t.type + '|' + t.category;
    const e = m.get(k) ?? { category: t.category, type: t.type, amount: 0 };
    e.amount += t.amount; m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.amount - a.amount);
}

export function inRange(txs: Transaction[], from: string, to: string): Transaction[] {
  return txs.filter(t => t.date >= from && t.date <= to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
}
