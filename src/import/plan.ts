import { db } from '../db/schema';
import { classify } from '../domain/fingerprint';
import type { ImportPlan, ParsedFile } from './types';

/** Vergleicht die Datei mit der Datenbank und markiert neue, doppelte und ähnliche Buchungen. */
export async function buildPlan(p: ParsedFile): Promise<ImportPlan> {
  const existing = await db.transactions.toArray();
  const index = { ids: new Set(existing.map(e => e.id)), fps: new Set(existing.map(e => e.fingerprint)) };
  const seenInFile = new Set<string>();
  const candidates = p.transactions.map(tx => {
    const c = classify(tx, existing, index);
    let status = c.status;
    if (status === 'new' && seenInFile.has(tx.fingerprint)) status = 'similar';
    seenInFile.add(tx.fingerprint);
    return { tx, status, match: c.match, selected: status === 'new' };
  });
  const alreadyImported = (await db.imports.where('hash').equals(p.hash).count()) > 0;
  return { ...p, candidates, alreadyImported };
}
