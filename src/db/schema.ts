import Dexie, { type Table } from 'dexie';
import type { Category, ImportRecord, MonthNote, Recurring, Setting, Transaction } from '../domain/types';

/**
 * Lokale Datenbank (IndexedDB über Dexie). Liegt nur auf diesem Gerät.
 * Schema-Änderungen immer als neue version(n) anhängen, nie bestehende ändern.
 */
export class HaushaltDB extends Dexie {
  transactions!: Table<Transaction, string>;
  recurring!: Table<Recurring, string>;
  categories!: Table<Category, string>;
  monthNotes!: Table<MonthNote, string>;
  imports!: Table<ImportRecord, string>;
  settings!: Table<Setting, string>;

  constructor(name = 'haushaltsplaner') {
    super(name);
    this.version(1).stores({
      transactions: 'id, date, type, category, fingerprint, recurringId',
      recurring: 'id',
      categories: 'id, type, order',
      monthNotes: 'month',
      imports: 'id, hash',
      settings: 'key'
    });
  }
}

export const db = new HaushaltDB();
