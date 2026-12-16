import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db/schema';
import { getSetting } from '../db/repo';
import { folderName, folderState, folderSupported, forgetFolder, pickFolder, reconnectFolder, scanInbox, writeBackupToFolder, type FolderState, type InboxFile } from '../folder/folder';
import { backupBlob, backupFileName } from '../export/backup';
import { shareOrDownload } from '../export/download';
import { todayISO, ymOf } from '../domain/dates';

export interface ReportReq { from: string; to: string; label: string }

export function ArchiveView({ onReport, onFile, toast, inboxTick }: {
  onReport: (r: { from: string; to: string }) => void;
  onFile: (f: File, fromInbox?: string) => void;
  toast: (s: string) => void;
  inboxTick: number;
}) {
  const [mode, setMode] = useState<'month' | 'range' | 'year'>('month');
  const [month, setMonth] = useState(ymOf());
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [to, setTo] = useState(todayISO());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [fs, setFs] = useState<FolderState>('unsupported');
  const [fname, setFname] = useState<string>();
  const [inbox, setInbox] = useState<InboxFile[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const imports = useLiveQuery(() => db.imports.toArray().then(a => a.sort((x, y) => y.importedAt - x.importedAt).slice(0, 5)), []) ?? [];
  const lastBackup = useLiveQuery(() => getSetting<number>('lastBackup'), []);
  const count = useLiveQuery(() => db.transactions.count(), []) ?? 0;

  async function refreshFolder() {
    const s = await folderState(); setFs(s); setFname(await folderName());
    setInbox(s === 'granted' ? await scanInbox() : []);
  }
  useEffect(() => { refreshFolder(); }, [inboxTick]);

  function report() {
    if (mode === 'month') { const [y, m] = month.split('-'); const last = new Date(Number(y), Number(m), 0).getDate(); onReport({ from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }); }
    else if (mode === 'year') onReport({ from: `${year}-01-01`, to: `${year}-12-31` });
    else { if (from > to) { toast('„Von“ liegt nach „Bis“'); return; } onReport({ from, to }); }
  }

  async function backup() {
    if (fs === 'granted') { const p = await writeBackupToFolder(); toast(`Backup gespeichert: ${p}`); return; }
    const r = await shareOrDownload(backupFileName(), await backupBlob());
    await db.settings.put({ key: 'lastBackup', value: Date.now() });
    toast(r === 'shared' ? 'Backup geteilt' : 'Backup heruntergeladen');
  }

  const daysSince = lastBackup ? Math.floor((Date.now() - lastBackup) / 86400000) : null;

  return (
    <div className="stack">
      <div className="panel">
        <h2>PDF-Bericht erstellen</h2>
        <p className="sub">Mit Einnahmen, Ausgaben, Kategorien, Saldo, allen Buchungen und Notizen. {fs === 'granted' ? `Wird in „${fname}/Berichte/“ gespeichert.` : 'Wird heruntergeladen.'}</p>
        <div className="seg" role="group" aria-label="Zeitraum">
          <button aria-pressed={mode === 'month'} onClick={() => setMode('month')}>Monat</button>
          <button aria-pressed={mode === 'range'} onClick={() => setMode('range')}>Zeitraum</button>
          <button aria-pressed={mode === 'year'} onClick={() => setMode('year')}>Jahr</button>
        </div>
        <div style={{ marginTop: 12 }}>
          {mode === 'month' && <label className="field">Monat<input className="input" type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>}
          {mode === 'year' && <label className="field">Jahr<input className="input" inputMode="numeric" value={year} onChange={e => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>}
          {mode === 'range' && <div className="grid2"><label className="field">Von<input className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="field">Bis<input className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div>}
        </div>
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={report}>PDF erstellen</button>
      </div>

      <div className="panel">
        <h2>Importieren</h2>
        <p className="sub">PDF-Berichte aus dieser App, Backups (.json) oder die CSV aus dem alten Haushaltsplan. Du siehst vorher eine Vorschau, doppelte Buchungen werden erkannt.</p>
        <input ref={fileRef} type="file" accept=".pdf,.json,.csv,application/pdf,application/json,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
        <button className="btn block" onClick={() => fileRef.current?.click()}>Datei auswählen …</button>
        {imports.length > 0 && <div style={{ marginTop: 10 }}>{imports.map(i => <div className="kv" key={i.id}><span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.fileName}</span><span className="num" style={{ fontSize: 12.5 }}>+{i.added}</span></div>)}</div>}
      </div>

      <div className="panel">
        <h2>Backup</h2>
        <p className="sub">Deine Daten liegen nur auf diesem Gerät ({count} Buchungen). Ein Backup schützt vor Verlust und bringt die Daten auf ein anderes Gerät.</p>
        {daysSince !== null && daysSince >= 7 && <div className="banner" style={{ marginBottom: 10 }}>Letztes Backup vor {daysSince} Tagen.</div>}
        <div className="grid2">
          <button className="btn primary" onClick={backup}>Backup sichern</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Backup einspielen</button>
        </div>
        <p className="sub" style={{ marginTop: 8, marginBottom: 0 }}>{lastBackup ? `Zuletzt: ${new Date(lastBackup).toLocaleString('de-DE')}` : 'Noch kein Backup.'}</p>
      </div>

      <div className="panel">
        <h2>PC-Ordner</h2>
        {fs === 'unsupported' && <p className="sub" style={{ margin: 0 }}>Nur am Computer in Chrome oder Edge verfügbar. Auf dem Handy nutzt du „Backup sichern“ und „Datei auswählen“.</p>}
        {fs === 'none' && <>
          <p className="sub">Wähle einen Ordner, z. B. „Dokumente/Haushalt“. Die App legt darin <b>Inbox</b>, <b>Berichte</b> und <b>Backups</b> an. Dateien in der Inbox werden beim Öffnen erkannt, Berichte und Backups landen automatisch dort.</p>
          <button className="btn primary block" onClick={async () => { try { const n = await pickFolder(); toast(`Ordner „${n}“ verbunden`); await refreshFolder(); await writeBackupToFolder(); } catch { /* abgebrochen */ } }}>Ordner wählen …</button>
        </>}
        {(fs === 'prompt' || fs === 'denied') && <>
          <p className="sub">Ordner „{fname}“ ist gemerkt. Chrome braucht nach dem Neustart einmal deine Erlaubnis.</p>
          <div className="row"><button className="btn primary" onClick={async () => { if (await reconnectFolder()) { toast('Ordner wieder verbunden'); await refreshFolder(); await writeBackupToFolder(); } }}>Zugriff erlauben</button>
            <button className="btn" onClick={async () => { await forgetFolder(); await refreshFolder(); }}>Anderen Ordner</button></div>
        </>}
        {fs === 'granted' && <>
          <div className="kv"><span>Verbunden</span><span className="num">{fname}/</span></div>
          <div className="kv"><span>Neue Dateien in Inbox</span><span className="num">{inbox.filter(i => !i.known).length}</span></div>
          {inbox.map(f => (
            <div key={f.name} className="kv" style={{ alignItems: 'center' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}{f.known && <span className="muted"> · schon importiert</span>}</span>
              <button className="btn small" onClick={() => onFile(f.file, f.name)}>{f.known ? 'Ansehen' : 'Einlesen'}</button>
            </div>
          ))}
          <div className="row" style={{ marginTop: 8 }}><button className="btn small" onClick={refreshFolder}>Inbox prüfen</button><button className="btn small" onClick={async () => { await forgetFolder(); await refreshFolder(); }}>Trennen</button></div>
        </>}
        {!folderSupported() && null}
      </div>
    </div>
  );
}
