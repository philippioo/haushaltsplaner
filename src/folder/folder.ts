import { db } from '../db/schema';
import { getSetting, setSetting } from '../db/repo';
import { buildBackup, backupFileName } from '../export/backup';
import { sha256 } from '../import/readFile';

/**
 * PC-Ordner-Workflow über die File System Access API (nur Chrome/Edge am Computer).
 *
 *   Haushalt/
 *   ├─ Inbox/                 hier PDFs/JSON ablegen → werden beim Öffnen der App erkannt
 *   │  └─ Importiert/         erledigte Dateien wandern hierher
 *   ├─ Berichte/2027/         PDF-Berichte landen hier
 *   └─ Backups/               haushalt-aktuell.json + ein Backup pro Tag
 *
 * Der Browser darf nur auf diesen einen Ordner zugreifen, und nur nachdem du ihn ausgewählt hast.
 * Nach einem Neustart des Browsers fragt Chrome evtl. einmal nach („Zugriff erlauben“).
 */
const KEY = 'folderHandle';
export type FolderState = 'unsupported' | 'none' | 'granted' | 'prompt' | 'denied';

export const folderSupported = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

async function handle(): Promise<FileSystemDirectoryHandle | undefined> { return getSetting<FileSystemDirectoryHandle>(KEY); }

export async function folderState(): Promise<FolderState> {
  if (!folderSupported()) return 'unsupported';
  const h = await handle(); if (!h) return 'none';
  const p = await h.queryPermission({ mode: 'readwrite' });
  return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt';
}
export async function folderName(): Promise<string | undefined> { return (await handle())?.name; }

/** Muss aus einem Klick heraus aufgerufen werden. */
export async function pickFolder(): Promise<string> {
  const h = await window.showDirectoryPicker!({ id: 'haushalt', mode: 'readwrite', startIn: 'documents' });
  await setSetting(KEY, h);
  await ensureStructure(h);
  return h.name;
}
/** Muss aus einem Klick heraus aufgerufen werden. */
export async function reconnectFolder(): Promise<boolean> {
  const h = await handle(); if (!h) return false;
  return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
}
export async function forgetFolder() { await db.settings.delete(KEY); }

async function ensureStructure(h: FileSystemDirectoryHandle) {
  const inbox = await h.getDirectoryHandle('Inbox', { create: true });
  await inbox.getDirectoryHandle('Importiert', { create: true });
  await h.getDirectoryHandle('Berichte', { create: true });
  await h.getDirectoryHandle('Backups', { create: true });
}

async function granted(): Promise<FileSystemDirectoryHandle | null> {
  if ((await folderState()) !== 'granted') return null;
  const h = (await handle())!; await ensureStructure(h); return h;
}

async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: Blob | Uint8Array | string) {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(data as any); await w.close();
}

/** Speichert einen Bericht unter Berichte/<Jahr>/. Gibt den Pfad zurück oder null (kein Ordner). */
export async function saveReport(year: string, fileName: string, bytes: Uint8Array): Promise<string | null> {
  const h = await granted(); if (!h) return null;
  const dir = await (await h.getDirectoryHandle('Berichte')).getDirectoryHandle(year, { create: true });
  await writeFile(dir, fileName, bytes);
  return `${h.name}/Berichte/${year}/${fileName}`;
}

/** Schreibt haushalt-aktuell.json (immer) und ein Tages-Backup. */
export async function writeBackupToFolder(): Promise<string | null> {
  const h = await granted(); if (!h) return null;
  const dir = await h.getDirectoryHandle('Backups');
  const json = JSON.stringify(await buildBackup(), null, 1);
  await writeFile(dir, 'haushalt-aktuell.json', json);
  await writeFile(dir, backupFileName(), json);
  await setSetting('lastBackup', Date.now());
  return `${h.name}/Backups/haushalt-aktuell.json`;
}

export interface InboxFile { name: string; file: File; hash: string; known: boolean }

/** Neue Dateien in Inbox/ (PDF, JSON, CSV). Bereits importierte (gleicher Hash) werden markiert. */
export async function scanInbox(): Promise<InboxFile[]> {
  const h = await granted(); if (!h) return [];
  const inbox = await h.getDirectoryHandle('Inbox');
  const out: InboxFile[] = [];
  for await (const entry of inbox.values()) {
    if (entry.kind !== 'file' || !/\.(pdf|json|csv)$/i.test(entry.name)) continue;
    const file = await (entry as FileSystemFileHandle).getFile();
    const hash = await sha256(await file.arrayBuffer());
    const known = (await db.imports.where('hash').equals(hash).count()) > 0;
    out.push({ name: entry.name, file, hash, known });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Verschiebt eine Datei aus Inbox/ nach Inbox/Importiert/. */
export async function archiveInboxFile(name: string) {
  const h = await granted(); if (!h) return;
  const inbox = await h.getDirectoryHandle('Inbox');
  const done = await inbox.getDirectoryHandle('Importiert', { create: true });
  const file = await (await inbox.getFileHandle(name)).getFile();
  let target = name;
  try { await done.getFileHandle(target); target = name.replace(/(\.\w+)$/, `-${Date.now()}$1`); } catch { /* frei */ }
  await writeFile(done, target, file);
  await inbox.removeEntry(name);
}
