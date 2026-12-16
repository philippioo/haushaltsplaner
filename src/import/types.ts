import type { Category, MonthNote, Recurring, Transaction } from '../domain/types';
import type { DupStatus } from '../domain/fingerprint';

export type ImportSource = 'embedded' | 'text' | 'backup' | 'csv';

export interface Candidate {
  tx: Transaction;
  status: DupStatus;
  match?: Transaction;
  selected: boolean;
}

export interface ParsedFile {
  kind: 'report-pdf' | 'backup-json' | 'legacy-csv';
  source: ImportSource;
  fileName: string;
  hash: string;
  label: string;
  transactions: Transaction[];
  monthNotes: MonthNote[];
  categories: Category[];
  recurring: Recurring[];
  warnings: string[];
}

export interface ImportPlan extends ParsedFile {
  candidates: Candidate[];
  alreadyImported: boolean;
}

export class ImportError extends Error {}
