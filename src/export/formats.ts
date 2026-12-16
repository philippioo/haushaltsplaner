import type { Category, MonthNote, Recurring, Transaction } from '../domain/types';

export const APP_ID = 'haushaltsplaner';
export const EMBED_NAME = 'haushalt-daten.json';

/** Vollständiges Backup (alle Daten). */
export interface BackupFile {
  app: typeof APP_ID;
  format: 'backup';
  version: 1;
  exportedAt: string;
  transactions: Transaction[];
  recurring: Recurring[];
  categories: Category[];
  monthNotes: MonthNote[];
}

/** Daten, die in jeden PDF-Bericht eingebettet werden (nur der Berichtszeitraum). */
export interface ReportData {
  app: typeof APP_ID;
  format: 'report';
  version: 1;
  exportedAt: string;
  period: { from: string; to: string; label: string };
  transactions: Transaction[];
  monthNotes: MonthNote[];
  categories: Category[];
}

/** Spaltenpositionen der Buchungstabelle im PDF. Werden auch beim Text-Import (Fallback) benutzt. */
export const COLS = { date: 40, desc: 100, cat: 312, type: 436, amountRight: 555 };
export const COL_BOUNDS = { desc: [95, 306], cat: [306, 430], type: [430, 486], amount: [486, 600] } as const;
