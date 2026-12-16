import type { Transaction, TxType } from '../domain/types';
import { COL_BOUNDS } from '../export/formats';
import { parseDE } from '../domain/dates';
import { parseCents } from '../domain/money';
import { fingerprint } from '../domain/fingerprint';

export interface TextItem { str: string; x: number; y: number }

const TYPE_BY_LABEL: Record<string, TxType> = { einnahme: 'in', ausgabe: 'out', sparen: 'save' };

/**
 * Fallback, falls die eingebetteten Daten fehlen (z. B. PDF wurde neu gespeichert oder gedruckt):
 * liest die Buchungstabelle eines Berichts aus dieser App anhand der Spaltenpositionen.
 * Funktioniert nur für Berichte dieser App, nicht für fremde PDFs.
 */
export function parseReportText(pages: TextItem[][]): Transaction[] {
  const out: Transaction[] = [];
  const now = Date.now();
  pages.forEach((items, p) => {
    const lines = new Map<number, TextItem[]>();
    for (const it of items) {
      if (!it.str.trim()) continue;
      const key = Math.round(it.y);
      const k = [...lines.keys()].find(y => Math.abs(y - key) <= 2) ?? key;
      lines.set(k, [...(lines.get(k) ?? []), it]);
    }
    for (const [, row] of lines) {
      row.sort((a, b) => a.x - b.x);
      const first = row[0];
      const date = first && first.x < 60 ? parseDE(first.str) : null;
      if (!date) continue;
      const col = (b: readonly [number, number]) => row.filter(i => i.x >= b[0] && i.x < b[1]).map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
      const typeLabel = col(COL_BOUNDS.type).toLowerCase();
      const type = TYPE_BY_LABEL[typeLabel];
      const amountStr = col(COL_BOUNDS.amount);
      const amount = parseCents(amountStr);
      if (!type || !(amount > 0)) continue;
      const description = col(COL_BOUNDS.desc).replace(/\s*\(regelm\.\)$/, '');
      const category = col(COL_BOUNDS.cat).replace(/…$/, '');
      const t = { date, type, amount, description };
      out.push({ id: `txt-${p}-${out.length}-${now}`, ...t, category, source: 'import', fingerprint: fingerprint(t), createdAt: now, updatedAt: now });
    }
  });
  return out;
}
