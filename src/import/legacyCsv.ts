import type { Transaction, TxType } from '../domain/types';
import { parseCents } from '../domain/money';
import { fingerprint } from '../domain/fingerprint';

/** CSV-Export des alten Haushaltsplans: Datum;Art;Beschreibung;Kategorie;Betrag */
export function parseLegacyCsv(text: string): Transaction[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length || !/^datum;art;beschreibung;kategorie;betrag/i.test(lines[0])) throw new Error('Unbekanntes CSV-Format');
  const types: Record<string, TxType> = { einnahme: 'in', ausgabe: 'out', sparen: 'save' };
  const now = Date.now();
  return lines.slice(1).map((l, i) => {
    const f = splitCsv(l);
    const type = types[(f[1] || '').toLowerCase()] ?? 'out';
    const amount = parseCents(f[4] || '');
    const t = { date: f[0], type, amount, description: f[2] || '' };
    return { id: `csv-${i}-${now}`, ...t, category: f[3] || '', source: 'migration' as const, fingerprint: fingerprint(t), createdAt: now, updatedAt: now };
  }).filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && t.amount > 0);
}
function splitCsv(line: string): string[] {
  const out: string[] = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ';') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
