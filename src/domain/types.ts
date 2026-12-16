/** Art einer Buchung: Einnahme, Ausgabe oder Sparen (Sparen zählt zur Sparquote). */
export type TxType = 'in' | 'out' | 'save';
export type TxSource = 'manual' | 'import' | 'recurring' | 'migration';

/** Beträge immer in Cent (ganze Zahlen), nie als Kommazahl speichern. */
export interface Transaction {
  id: string;
  date: string; // JJJJ-MM-TT
  type: TxType;
  amount: number; // Cent, immer positiv
  category: string;
  description: string;
  note?: string;
  recurringId?: string;
  recurringMonth?: string; // JJJJ-MM
  source: TxSource;
  fingerprint: string;
  createdAt: number;
  updatedAt: number;
}

export interface Recurring {
  id: string;
  type: TxType;
  description: string;
  amount: number; // Cent
  category: string;
  day: number; // 1–31
  every: 1 | 3 | 6 | 12;
  start: string; // JJJJ-MM
  end?: string; // JJJJ-MM, einschließlich
  skip: string[]; // ausgelassene Monate
  createdAt: number;
}

export interface Category {
  id: string;
  type: TxType;
  name: string;
  keywords: string; // kommagetrennt, für die automatische Zuordnung
  order: number;
  archived?: boolean;
}

export interface MonthNote {
  month: string; // JJJJ-MM
  text: string;
  updatedAt: number;
}

export interface ImportRecord {
  id: string;
  hash: string; // SHA-256 der Datei
  fileName: string;
  kind: 'report-pdf' | 'backup-json' | 'legacy-csv';
  importedAt: number;
  added: number;
  skipped: number;
}

export interface Setting {
  key: string;
  value: unknown;
}

export const TYPE_LABEL: Record<TxType, string> = { in: 'Einnahme', out: 'Ausgabe', save: 'Sparen' };
