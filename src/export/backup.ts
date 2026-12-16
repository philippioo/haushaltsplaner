import { db } from '../db/schema';
import { APP_ID, type BackupFile } from './formats';
import { todayISO } from '../domain/dates';

export async function buildBackup(): Promise<BackupFile> {
  const [transactions, recurring, categories, monthNotes] = await Promise.all([
    db.transactions.orderBy('date').toArray(), db.recurring.toArray(), db.categories.toArray(), db.monthNotes.toArray()
  ]);
  return { app: APP_ID, format: 'backup', version: 1, exportedAt: new Date().toISOString(), transactions, recurring, categories, monthNotes };
}

export function backupFileName(d = new Date()) { return `haushalt-backup-${todayISO(d)}.json`; }

export async function backupBlob(): Promise<Blob> {
  return new Blob([JSON.stringify(await buildBackup(), null, 1)], { type: 'application/json' });
}
