import type { ParsedFile } from './types';
import { ImportError } from './types';
import { APP_ID, EMBED_NAME, type BackupFile, type ReportData } from '../export/formats';
import { parseReportText, type TextItem } from './textReport';
import { parseLegacyCsv } from './legacyCsv';
import { fingerprint } from '../domain/fingerprint';
import { fmtDate } from '../domain/dates';
import type { Transaction } from '../domain/types';

export async function sha256(bytes: ArrayBuffer): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Liest PDF (Bericht), JSON (Backup/Berichtsdaten) oder CSV (alter Haushaltsplan). */
export async function readImportFile(file: File | { name: string; arrayBuffer(): Promise<ArrayBuffer> }): Promise<ParsedFile> {
  const buf = await file.arrayBuffer();
  const hash = await sha256(buf);
  const name = file.name;
  const head = new Uint8Array(buf.slice(0, 5));
  const isPdf = String.fromCharCode(...head) === '%PDF-';
  if (isPdf) return readPdf(buf, name, hash);
  const text = new TextDecoder().decode(buf);
  if (/\.csv$/i.test(name) || /^﻿?datum;/i.test(text)) {
    const transactions = parseLegacyCsv(text);
    return base('legacy-csv', 'csv', name, hash, 'CSV aus dem alten Haushaltsplan', transactions, ['Aus der CSV kommen nur Buchungen, keine Wiederholungen und keine Stichwort-Regeln.']);
  }
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ImportError('Die Datei ist weder PDF noch JSON noch CSV.'); }
  return fromJson(json, name, hash, 'backup');
}

function base(kind: ParsedFile['kind'], source: ParsedFile['source'], fileName: string, hash: string, label: string, transactions: Transaction[], warnings: string[] = []): ParsedFile {
  return { kind, source, fileName, hash, label, transactions, monthNotes: [], categories: [], recurring: [], warnings };
}

function fromJson(json: any, name: string, hash: string, source: ParsedFile['source']): ParsedFile {
  if (!json || json.app !== APP_ID) throw new ImportError('Diese Datei stammt nicht aus dem Haushaltsplaner.');
  const tx: Transaction[] = (json.transactions ?? []).map((t: Transaction) => ({ ...t, fingerprint: fingerprint(t) }));
  if (json.format === 'backup') {
    const b = json as BackupFile;
    return { kind: 'backup-json', source: 'backup', fileName: name, hash, label: `Backup vom ${fmtDate(b.exportedAt.slice(0, 10))}`, transactions: tx, monthNotes: b.monthNotes ?? [], categories: b.categories ?? [], recurring: b.recurring ?? [], warnings: [] };
  }
  if (json.format === 'report') {
    const r = json as ReportData;
    return { kind: 'report-pdf', source, fileName: name, hash, label: `Bericht ${r.period.label}`, transactions: tx, monthNotes: r.monthNotes ?? [], categories: r.categories ?? [], recurring: [], warnings: [] };
  }
  throw new ImportError('Unbekanntes Dateiformat.');
}

async function readPdf(buf: ArrayBuffer, name: string, hash: string): Promise<ParsedFile> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  try {
    const att = await doc.getAttachments();
    const entry = att && (att[EMBED_NAME] ?? Object.values(att).find((a: any) => a?.filename === EMBED_NAME));
    if (entry?.content) {
      const json = JSON.parse(new TextDecoder().decode(entry.content));
      return fromJson(json, name, hash, 'embedded');
    }
    // Fallback: Text lesen
    const pages: TextItem[][] = [];
    let chars = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i);
      const tc = await p.getTextContent();
      const items = (tc.items as any[]).filter(it => 'str' in it).map(it => ({ str: it.str as string, x: it.transform[4] as number, y: it.transform[5] as number }));
      chars += items.reduce((s, it) => s + it.str.length, 0);
      pages.push(items);
    }
    if (chars < 20) throw new ImportError('Dieses PDF enthält keinen lesbaren Text (vermutlich gescannt). Importiert werden können nur Berichte aus dieser App.');
    const transactions = parseReportText(pages);
    if (!transactions.length) throw new ImportError('Im PDF wurden keine Buchungen erkannt. Importiert werden können nur Berichte aus dieser App.');
    return base('report-pdf', 'text', name, hash, 'Bericht (aus dem Text gelesen)', transactions,
      ['Die eingebetteten Daten fehlen, deshalb wurde der Text gelesen. Lange Beschreibungen können abgeschnitten sein und Notizen fehlen. Bitte prüfen.']);
  } finally {
    doc.destroy();
  }
}
