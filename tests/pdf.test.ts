import { describe, expect, it } from 'vitest';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildReportPdf } from '../src/export/pdfReport';
import { parseReportText, type TextItem } from '../src/import/textReport';
import { EMBED_NAME } from '../src/export/formats';
import { fingerprint } from '../src/domain/fingerprint';
import { defaultCategories } from '../src/domain/categories';
import type { Transaction } from '../src/domain/types';

const mk = (i: number, p: Partial<Transaction>): Transaction => {
  const b = { id: `t${i}`, date: '2027-01-01', type: 'out' as const, amount: 1000, category: 'Sonstiges', description: 'x', source: 'manual' as const, createdAt: i, updatedAt: i, ...p };
  return { ...b, fingerprint: fingerprint(b) };
};
const txs: Transaction[] = [
  mk(1, { type: 'in', amount: 218100, category: 'Gehalt', description: 'Gehalt Ricoh', recurringId: 'r1' }),
  mk(2, { amount: 62500, category: 'Wohnen', description: 'Anteil Fixkosten (Miete, Strom)', recurringId: 'r2' }),
  mk(3, { date: '2027-01-03', type: 'save', amount: 50000, category: 'Hochzeit', description: 'Hochzeitskonto' }),
  mk(4, { date: '2027-01-12', amount: 5430, category: 'Lebensmittel', description: 'REWE Wocheneinkauf – Grillzeug & Getränke für Samstag', note: 'mit Chantal' }),
  mk(5, { date: '2027-01-20', amount: 5900, category: 'TCG', description: 'PayPal-Rate Pokémon-Set' }),
  ...Array.from({ length: 70 }, (_, i) => mk(10 + i, { date: `2027-01-${String(1 + (i % 28)).padStart(2, '0')}`, amount: 199 + i, category: 'Lebensmittel', description: `Bäcker ${i}` }))
];

async function load(bytes: Uint8Array) {
  return pdfjs.getDocument({ data: bytes.slice(), useWorkerFetch: false, isEvalSupported: false }).promise;
}

describe('PDF-Bericht', () => {
  it('bettet die Daten ein und lässt sich 1:1 wieder lesen', async () => {
    const bytes = await buildReportPdf({ from: '2027-01-01', to: '2027-01-31', label: 'Januar 2027', transactions: txs, notes: [{ month: '2027-01', text: 'Autoversicherung + GEZ fällig.\nKleidung ausgesetzt.', updatedAt: 0 }], categories: defaultCategories() });
    const doc = await load(bytes);
    expect(doc.numPages).toBeGreaterThan(1);
    const att = await doc.getAttachments();
    const data = JSON.parse(new TextDecoder().decode(att[EMBED_NAME].content));
    expect(data.format).toBe('report');
    expect(data.transactions).toHaveLength(txs.length);
    expect(data.transactions[3].description).toBe(txs[3].description);
    expect(data.monthNotes[0].text).toContain('GEZ');
  });

  it('Text-Fallback erkennt alle Buchungen eines eigenen Berichts', async () => {
    const bytes = await buildReportPdf({ from: '2027-01-01', to: '2027-01-31', label: 'Januar 2027', transactions: txs, notes: [], categories: [] });
    const doc = await load(bytes);
    const pages: TextItem[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      pages.push((tc.items as any[]).filter(x => 'str' in x).map(x => ({ str: x.str, x: x.transform[4], y: x.transform[5] })));
    }
    const got = parseReportText(pages);
    expect(got).toHaveLength(txs.length);
    const sum = (a: Array<{ amount: number }>) => a.reduce((s, t) => s + t.amount, 0);
    expect(sum(got)).toBe(sum(txs));
    expect(got.find(t => t.description.startsWith('PayPal'))?.category).toBe('TCG');
    expect(got.find(t => t.type === 'in')?.description).toBe('Gehalt Ricoh');
  });
});
