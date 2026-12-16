import type { Category, TxType } from './types';

/** Startkategorien (übernommen aus dem bisherigen Haushaltsplan). */
const BASE: Array<[TxType, string, string]> = [
  ['in', 'Gehalt', 'gehalt, lohn, vergütung, arbeitgeber'],
  ['in', 'Nebeneinkünfte', 'nebenjob, verkauf, kleinanzeigen, erstattung, rückzahlung'],
  ['in', 'Sonstige Einnahmen', ''],
  ['out', 'Wohnen', 'miete, nebenkosten, strom, stadtwerke, gas, wasser, internet, telekom, vodafone, rundfunk, gez, ikea'],
  ['out', 'Lebensmittel', 'rewe, edeka, aldi, lidl, kaufland, penny, netto, rossmann, drogerie, bäcker, metzger, supermarkt'],
  ['out', 'Restaurant & Lieferdienst', 'lieferando, wolt, uber eats, restaurant, mcdonald, burger king, kfc, pizza, döner, café, cafe, starbucks, imbiss'],
  ['out', 'Mobilität', 'tankstelle, benzin, shell, aral, esso, bahn, deutschlandticket, parkhaus, parkplatz, parken, werkstatt, tüv, taxi'],
  ['out', 'Versicherungen', 'versicherung, allianz, huk, haftpflicht, rechtsschutz, krankenkasse'],
  ['out', 'Abos & Medien', 'netflix, spotify, disney, prime video, youtube premium, dazn, sky, apple music, icloud, claude, abo, aldi talk'],
  ['out', 'Schulden & Raten', 'rate, kredit, ratenkauf, finanzierung, paypal ratenzahlung, klarna'],
  ['out', 'Freizeit & Gaming', 'steam, playstation, xbox, nintendo, epic games, kino, konzert, ticket, stadion, fußball'],
  ['out', 'TCG', 'topps, pokemon, pokémon, one piece, whatnot, yu-gi-oh, lorcana, panini, cardmarket, booster, tcg'],
  ['out', 'Sport & Gesundheit', 'fitnessstudio, fitness, mcfit, gym, apotheke, arzt, zahnarzt, physio, friseur'],
  ['out', 'Shopping', 'amazon, zalando, otto, ebay, mediamarkt, saturn, h&m, zara, kleidung, schuhe'],
  ['out', 'Sonstiges', ''],
  ['save', 'Notgroschen', 'notgroschen, tagesgeld, notfallreserve, rücklage'],
  ['save', 'Investieren', 'etf, aktie, depot, sparplan, trade republic, scalable, bitcoin, krypto, nvidia'],
  ['save', 'Hochzeit', 'hochzeit'],
  ['save', 'Sonstiges Sparen', 'bausparvertrag, sparen']
];

export const FALLBACK: Record<TxType, string> = { in: 'Sonstige Einnahmen', out: 'Sonstiges', save: 'Sonstiges Sparen' };

export function defaultCategories(): Category[] {
  return BASE.map(([type, name, keywords], i) => ({ id: `cat-${type}-${slug(name)}`, type, name, keywords, order: i }));
}

export function slug(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Kategorie aus dem Text erraten (Stichwort-Regeln). */
export function guessCategory(type: TxType, description: string, cats: Category[]): string {
  const d = description.toLowerCase();
  if (!d.trim()) return FALLBACK[type];
  for (const c of cats.filter(c => c.type === type && !c.archived).sort((a, b) => a.order - b.order)) {
    const kws = c.keywords.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
    if (kws.some(k => d.includes(k))) return c.name;
  }
  return FALLBACK[type];
}
