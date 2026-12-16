import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Category, MonthNote, Transaction } from '../domain/types';
import { TYPE_LABEL } from '../domain/types';
import { byCategory, totals } from '../domain/summary';
import { fmtDate, MONTHS_LONG, ymLabel } from '../domain/dates';
import { num } from '../domain/money';
import { APP_ID, COLS, EMBED_NAME, type ReportData } from './formats';

const A4: [number, number] = [595.28, 841.89];
const M = 40, W = A4[0] - 2 * M;
const C = {
  ink: rgb(0.08, 0.13, 0.17), muted: rgb(0.35, 0.41, 0.46), line: rgb(0.86, 0.89, 0.92), soft: rgb(0.95, 0.96, 0.97),
  accent: rgb(0.14, 0.33, 0.78), inn: rgb(0.09, 0.5, 0.35), out: rgb(0.75, 0.26, 0.22)
};

export interface ReportInput {
  from: string; to: string; label: string;
  transactions: Transaction[]; notes: MonthNote[]; categories: Category[];
}

/** Erstellt den PDF-Bericht. Die Buchungen werden zusätzlich als JSON eingebettet (exakter Re-Import). */
export async function buildReportPdf(r: ReportInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(`Haushaltsbericht ${r.label}`);
  pdf.setSubject(`Haushaltsbericht ${r.from} bis ${r.to}`);
  pdf.setAuthor('Haushaltsplaner');
  pdf.setCreator('Haushaltsplaner (PWA)');
  pdf.setKeywords([APP_ID, 'report-v1']);

  let page!: PDFPage; let y = 0;
  const newPage = () => { page = pdf.addPage(A4); y = A4[1] - M; };
  const ensure = (h: number, onBreak?: () => void) => { if (y - h < M + 30) { newPage(); onBreak?.(); } };
  const txt = (s: string, x: number, yy: number, size = 10, f: PDFFont = font, color = C.ink) =>
    page.drawText(safe(s, f), { x, y: yy, size, font: f, color });
  const right = (s: string, xr: number, yy: number, size = 10, f: PDFFont = font, color = C.ink) => {
    const t = safe(s, f); page.drawText(t, { x: xr - f.widthOfTextAtSize(t, size), y: yy, size, font: f, color });
  };
  const hr = (yy: number, color = C.line, th = 0.7) => page.drawLine({ start: { x: M, y: yy }, end: { x: M + W, y: yy }, thickness: th, color });
  const h2 = (s: string) => { ensure(40); y -= 22; txt(s, M, y, 13, bold); y -= 8; hr(y); y -= 4; };

  newPage();
  // Kopf
  txt('Haushaltsbericht', M, y - 18, 22, bold); y -= 40;
  txt(r.label, M, y, 13, font, C.accent); y -= 16;
  const now = new Date();
  txt(`Zeitraum ${fmtDate(r.from)} – ${fmtDate(r.to)} · erstellt am ${fmtDate(now.toISOString().slice(0, 10))} um ${now.toTimeString().slice(0, 5)} Uhr`, M, y, 9, font, C.muted);
  y -= 14; hr(y, C.ink, 1.2); y -= 14;

  // Kennzahlen
  const tt = totals(r.transactions);
  const boxes: Array<[string, number, typeof C.ink, string]> = [
    ['Einnahmen', tt.income, C.inn, '+'], ['Ausgaben', tt.expense, C.out, '-'], ['Sparen', tt.saving, C.accent, ''],
    [tt.free >= 0 ? 'Frei verfügbar' : 'Minus', Math.abs(tt.free), tt.free >= 0 ? C.inn : C.out, tt.free >= 0 ? '+' : '-']
  ];
  const bw = (W - 3 * 8) / 4, bh = 50;
  boxes.forEach(([l, v, col, sign], i) => {
    const x = M + i * (bw + 8);
    page.drawRectangle({ x, y: y - bh, width: bw, height: bh, color: C.soft, borderColor: C.line, borderWidth: 0.7 });
    txt(l.toUpperCase(), x + 10, y - 16, 7.5, bold, C.muted);
    txt(`${sign}${num(v)} €`, x + 10, y - 36, 13, bold, col);
  });
  y -= bh + 16;
  txt(`Sparquote: ${tt.rate === null ? '–' : (tt.rate * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %'}   ·   davon regelmäßige Ausgaben (Fixkosten): ${num(tt.fixed)} €   ·   ${r.transactions.length} Buchungen`, M, y, 9, font, C.muted);
  y -= 6;

  // Monate (nur bei mehreren Monaten)
  const months = [...new Set(r.transactions.map(t => t.date.slice(0, 7)))].sort();
  if (r.from.slice(0, 7) !== r.to.slice(0, 7)) {
    h2('Monate');
    const head = () => { y -= 12; txt('Monat', M, y, 8, bold, C.muted); right('Einnahmen', 300, y, 8, bold, C.muted); right('Ausgaben', 385, y, 8, bold, C.muted); right('Sparen', 470, y, 8, bold, C.muted); right('Frei verfügbar', M + W, y, 8, bold, C.muted); y -= 6; hr(y); };
    head();
    for (const ym of months) {
      ensure(16, head);
      const s = totals(r.transactions.filter(t => t.date.startsWith(ym)));
      y -= 14;
      txt(ymLabel(ym), M, y, 9.5); right(num(s.income), 300, y, 9.5, font, C.inn); right(num(s.expense), 385, y, 9.5, font, C.out);
      right(num(s.saving), 470, y, 9.5, font, C.accent); right((s.free >= 0 ? '+' : '-') + num(Math.abs(s.free)), M + W, y, 9.5, bold, s.free >= 0 ? C.inn : C.out);
      y -= 4; hr(y);
    }
  }

  // Kategorien
  h2('Ausgaben und Sparen nach Kategorie');
  const cats = byCategory(r.transactions);
  const base = tt.expense + tt.saving;
  if (!cats.length) { y -= 14; txt('Keine Ausgaben im Zeitraum.', M, y, 9.5, font, C.muted); }
  for (const c of cats) {
    ensure(16);
    y -= 14;
    txt(cut(c.category, font, 9.5, 200), M, y, 9.5);
    txt(TYPE_LABEL[c.type], 250, y, 8.5, font, C.muted);
    const p = base ? c.amount / base : 0;
    page.drawRectangle({ x: 310, y: y - 1, width: 150, height: 7, color: C.soft });
    page.drawRectangle({ x: 310, y: y - 1, width: Math.max(1, 150 * p), height: 7, color: c.type === 'save' ? C.accent : C.out });
    right(`${Math.round(p * 100)} %`, 495, y, 8.5, font, C.muted);
    right(`${num(c.amount)} €`, M + W, y, 9.5);
    y -= 4; hr(y);
  }
  const incCats = byCategory(r.transactions, ['in']);
  if (incCats.length) {
    ensure(20); y -= 16; txt('Einnahmen nach Kategorie', M, y, 9, bold, C.muted);
    for (const c of incCats) { ensure(14); y -= 13; txt(cut(c.category, font, 9.5, 240), M, y, 9.5); right(`+${num(c.amount)} €`, M + W, y, 9.5, font, C.inn); }
    y -= 4;
  }

  // Buchungen
  h2('Alle Buchungen');
  const th = () => {
    y -= 12;
    txt('Datum', COLS.date, y, 8, bold, C.muted); txt('Beschreibung', COLS.desc, y, 8, bold, C.muted); txt('Kategorie', COLS.cat, y, 8, bold, C.muted);
    txt('Art', COLS.type, y, 8, bold, C.muted); right('Betrag', COLS.amountRight, y, 8, bold, C.muted); y -= 6; hr(y);
  };
  th();
  let lastMonth = '';
  for (const t of r.transactions) {
    const ym = t.date.slice(0, 7);
    if (months.length > 1 && ym !== lastMonth) {
      ensure(30, th); y -= 15; txt(MONTHS_LONG[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4), M, y, 9, bold, C.accent); y -= 3; lastMonth = ym;
    }
    ensure(16, th);
    y -= 13;
    const col = t.type === 'in' ? C.inn : t.type === 'save' ? C.accent : C.out;
    txt(fmtDate(t.date), COLS.date, y, 9);
    txt(cut(t.description + (t.recurringId ? ' (regelm.)' : ''), font, 9, COLS.cat - COLS.desc - 8), COLS.desc, y, 9);
    txt(cut(t.category, font, 8.5, COLS.type - COLS.cat - 6), COLS.cat, y, 8.5, font, C.muted);
    txt(TYPE_LABEL[t.type], COLS.type, y, 8.5, font, C.muted);
    right(`${t.type === 'in' ? '+' : '-'}${num(t.amount)} €`, COLS.amountRight, y, 9, bold, col);
    if (t.note) { ensure(12, th); y -= 10; txt(cut('Notiz: ' + t.note, font, 7.5, W - 60), COLS.desc, y, 7.5, font, C.muted); }
    y -= 4; hr(y);
  }
  if (!r.transactions.length) { y -= 14; txt('Keine Buchungen im Zeitraum.', M, y, 9.5, font, C.muted); }

  // Notizen
  const notes = r.notes.filter(n => n.text.trim()).sort((a, b) => a.month.localeCompare(b.month));
  if (notes.length) {
    h2('Notizen');
    for (const n of notes) {
      ensure(30); y -= 14; txt(ymLabel(n.month), M, y, 9.5, bold); y -= 2;
      for (const line of wrap(n.text, font, 9.5, W)) { ensure(14); y -= 13; txt(line, M, y, 9.5); }
      y -= 4;
    }
  }

  // Fußzeile
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(safe(`Haushaltsplaner · ${r.label} · Seite ${i + 1} von ${pages.length}`, font), { x: M, y: 22, size: 7.5, font, color: C.muted });
    const s = safe('Buchungsdaten eingebettet (haushalt-daten.json) für den Import', font);
    p.drawText(s, { x: M + W - font.widthOfTextAtSize(s, 7.5), y: 22, size: 7.5, font, color: C.muted });
  });

  const data: ReportData = {
    app: APP_ID, format: 'report', version: 1, exportedAt: new Date().toISOString(),
    period: { from: r.from, to: r.to, label: r.label }, transactions: r.transactions, monthNotes: notes,
    categories: r.categories.filter(c => r.transactions.some(t => t.type === c.type && t.category === c.name))
  };
  await pdf.attach(new TextEncoder().encode(JSON.stringify(data)), EMBED_NAME, {
    mimeType: 'application/json', description: 'Buchungsdaten für den Re-Import in den Haushaltsplaner', creationDate: now, modificationDate: now
  });
  return pdf.save();
}

/** Nur Zeichen, die die Standardschrift (WinAnsi) kann. */
export function safe(s: string, f: PDFFont): string {
  const repl: Record<string, string> = { '→': '->', '↻': '', '−': '-', ' ': ' ', ' ': ' ', '\n': ' ', '\t': ' ' };
  let out = '';
  for (const ch of s) {
    const c = repl[ch] ?? ch;
    try { f.encodeText(c); out += c; } catch { out += '?'; }
  }
  return out;
}
function cut(s: string, f: PDFFont, size: number, maxW: number): string {
  let t = safe(s, f);
  if (f.widthOfTextAtSize(t, size) <= maxW) return t;
  while (t.length > 1 && f.widthOfTextAtSize(t + '…', size) > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
function wrap(s: string, f: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of s.split(/\n/)) {
    let line = '';
    for (const w of safe(para, f).split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (f.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
