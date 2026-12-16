import { describe, expect, it } from 'vitest';
import { parseCents } from '../src/domain/money';
import { classify, fingerprint } from '../src/domain/fingerprint';
import { dueMonths, pendingRecurring } from '../src/domain/recurring';
import { guessCategory, defaultCategories } from '../src/domain/categories';
import { totals } from '../src/domain/summary';
import type { Recurring, Transaction } from '../src/domain/types';

const tx = (p: Partial<Transaction>): Transaction => {
  const b = { id: 'x', date: '2027-01-05', type: 'out' as const, amount: 1250, category: 'Lebensmittel', description: 'REWE', source: 'manual' as const, createdAt: 0, updatedAt: 0, ...p };
  return { ...b, fingerprint: fingerprint(b) };
};

describe('Beträge', () => {
  it('liest deutsche Schreibweisen', () => {
    expect(parseCents('12,50')).toBe(1250);
    expect(parseCents('1.234,56 €')).toBe(123456);
    expect(parseCents('-2.181,00 €')).toBe(218100);
    expect(parseCents('7.500')).toBe(750000);
    expect(parseCents('12.5')).toBe(1250);
    expect(parseCents('abc')).toBeNaN();
    expect(parseCents('0')).toBeNaN();
  });
});

describe('Duplikate', () => {
  const existing = [tx({ id: 'a', description: 'REWE Wocheneinkauf' })];
  it('gleiche ID = doppelt', () => expect(classify(tx({ id: 'a' }), existing).status).toBe('duplicate'));
  it('gleicher Fingerabdruck = doppelt', () => expect(classify(tx({ id: 'b', description: 'rewe  wocheneinkauf' }), existing).status).toBe('duplicate'));
  it('2 Tage später, ähnlicher Text = ähnlich', () => expect(classify(tx({ id: 'c', date: '2027-01-07', description: 'REWE Einkauf' }), existing).status).toBe('similar'));
  it('anderer Betrag = neu', () => expect(classify(tx({ id: 'd', amount: 999, description: 'REWE Wocheneinkauf' }), existing).status).toBe('new'));
});

describe('Wiederholungen', () => {
  const r: Recurring = { id: 'r1', type: 'out', description: 'Autoversicherung', amount: 13520, category: 'Versicherungen', day: 31, every: 3, start: '2027-01', skip: ['2027-07'], createdAt: 0 };
  it('alle 3 Monate, ausgelassener Monat fehlt', () => expect(dueMonths(r, '2027-12')).toEqual(['2027-01', '2027-04', '2027-10']));
  it('Enddatum wird beachtet', () => expect(dueMonths({ ...r, every: 1, skip: [], end: '2027-03' }, '2027-12')).toEqual(['2027-01', '2027-02', '2027-03']));
  it('erzeugt fehlende Buchungen mit Monatsende', () => {
    const add = pendingRecurring([{ ...r, every: 1, skip: [] }], [], '2027-02');
    expect(add.map(t => t.date)).toEqual(['2027-01-31', '2027-02-28']);
  });
  it('keine Doppelten, wenn gleicher Posten schon importiert wurde', () => {
    const imported = tx({ id: 'other-device', date: '2027-01-31', description: 'Autoversicherung', amount: 13520, recurringId: 'r-anderes-geraet' });
    expect(pendingRecurring([{ ...r, every: 1, skip: [] }], [imported], '2027-01')).toHaveLength(0);
  });
});

describe('Kategorien und Summen', () => {
  const cats = defaultCategories();
  it('rät Kategorien aus dem Text', () => {
    expect(guessCategory('out', 'Lieferando Pizza', cats)).toBe('Restaurant & Lieferdienst');
    expect(guessCategory('out', 'Cardmarket Booster', cats)).toBe('TCG');
    expect(guessCategory('save', 'Nvidia Sparplan', cats)).toBe('Investieren');
    expect(guessCategory('out', 'irgendwas', cats)).toBe('Sonstiges');
  });
  it('frei verfügbar = Einnahmen − Ausgaben − Sparen', () => {
    const t = totals([tx({ type: 'in', amount: 218100 }), tx({ amount: 130600, recurringId: 'r' }), tx({ type: 'save', amount: 67500 })]);
    expect(t.free).toBe(20000); expect(t.fixed).toBe(130600); expect(Math.round(t.rate! * 100)).toBe(31);
  });
});

import { parseLegacyCsv } from '../src/import/legacyCsv';
describe('CSV aus dem alten Haushaltsplan', () => {
  it('liest Arten, Beträge und Anführungszeichen', () => {
    const csv = '﻿Datum;Art;Beschreibung;Kategorie;Betrag\n2027-01-01;Einnahme;"Gehalt Ricoh";"Gehalt";2181\n2027-01-02;Ausgabe;"MacBook ""Air"" Rate";"Schulden & Raten";-170,5\n2027-01-03;Sparen;"Hochzeit";"Hochzeit";-500';
    const r = parseLegacyCsv(csv);
    expect(r.map(t => [t.type, t.amount, t.description])).toEqual([['in', 218100, 'Gehalt Ricoh'], ['out', 17050, 'MacBook "Air" Rate'], ['save', 50000, 'Hochzeit']]);
  });
});
