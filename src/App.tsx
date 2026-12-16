import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from './db/schema';
import { ensureSeed, onDataChange, runRecurring } from './db/repo';
import type { Transaction } from './domain/types';
import { fmtDate, lastDay, ymLabel, ymOf } from './domain/dates';
import { inRange } from './domain/summary';
import { archiveInboxFile, folderState, saveReport, scanInbox, writeBackupToFolder } from './folder/folder';
import { download } from './export/download';
import { readImportFile } from './import/readFile';
import { buildPlan } from './import/plan';
import { ImportError, type ImportPlan } from './import/types';
import { Icon } from './ui/common';
import { MonthView } from './ui/MonthView';
import { YearView } from './ui/YearView';
import { RecurringView } from './ui/RecurringView';
import { ArchiveView } from './ui/ArchiveView';
import { CategoriesView } from './ui/CategoriesView';
import { TxSheet } from './ui/TxSheet';
import { ImportSheet } from './ui/ImportSheet';

type Tab = 'month' | 'year' | 'fix' | 'archive' | 'cats';
const TABS: Array<[Tab, string, string]> = [['month', 'Monat', 'month'], ['year', 'Jahr', 'year'], ['fix', 'Fix', 'repeat'], ['archive', 'Ablage', 'archive'], ['cats', 'Kategorien', 'tags']];

export function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('month');
  const [ym, setYm] = useState(ymOf());
  const [year, setYear] = useState(new Date().getFullYear());
  const [editor, setEditor] = useState<{ tx?: Transaction } | null>(null);
  const [plan, setPlan] = useState<{ plan: ImportPlan; inbox?: string } | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [inboxNew, setInboxNew] = useState(0);
  const [inboxTick, setInboxTick] = useState(0);
  const toastTimer = useRef<number>();

  const toast = useCallback((s: string) => {
    setToastMsg(s); window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 3200);
  }, []);

  useEffect(() => {
    (async () => {
      try { await navigator.storage?.persist?.(); } catch { /* egal */ }
      await ensureSeed();
      await runRecurring();
      setReady(true);
      if ((await folderState()) === 'granted') {
        setInboxNew((await scanInbox()).filter(f => !f.known).length);
        await writeBackupToFolder();
      }
    })();
    // Automatisches Backup in den PC-Ordner, kurz nach jeder Änderung
    let t: number | undefined;
    const off = onDataChange(() => { window.clearTimeout(t); t = window.setTimeout(() => { writeBackupToFolder().catch(() => {}); }, 4000); });
    const vis = () => { if (document.visibilityState === 'visible') runRecurring(); };
    document.addEventListener('visibilitychange', vis);
    return () => { off(); document.removeEventListener('visibilitychange', vis); };
  }, []);

  async function makeReport({ from, to }: { from: string; to: string }) {
    try {
      const [all, notes, categories] = await Promise.all([
        db.transactions.where('date').between(from, to, true, true).toArray(),
        db.monthNotes.where('month').between(from.slice(0, 7), to.slice(0, 7), true, true).toArray(),
        db.categories.toArray()
      ]);
      const sameMonth = from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01') && to.slice(8) === String(lastDay(to.slice(0, 7)));
      const fullYear = from.endsWith('-01-01') && to.endsWith('-12-31') && from.slice(0, 4) === to.slice(0, 4);
      const label = sameMonth ? ymLabel(from.slice(0, 7)) : fullYear ? `Jahr ${from.slice(0, 4)}` : `${fmtDate(from)} – ${fmtDate(to)}`;
      const name = sameMonth ? `Haushalt_${from.slice(0, 7)}.pdf` : fullYear ? `Haushalt_${from.slice(0, 4)}.pdf` : `Haushalt_${from}_bis_${to}.pdf`;
      const { buildReportPdf } = await import('./export/pdfReport');
      const bytes = await buildReportPdf({ from, to, label, transactions: inRange(all, from, to), notes, categories });
      const path = await saveReport(from.slice(0, 4), name, bytes);
      if (path) toast(`Gespeichert: ${path}`);
      else { download(name, bytes, 'application/pdf'); toast('PDF heruntergeladen'); }
    } catch (e) {
      console.error(e); toast('PDF konnte nicht erstellt werden');
    }
  }

  async function openFile(f: File, inbox?: string) {
    try {
      const parsed = await readImportFile(f);
      setPlan({ plan: await buildPlan(parsed), inbox });
    } catch (e) {
      console.error(e);
      toast(e instanceof ImportError ? e.message : 'Datei konnte nicht gelesen werden');
    }
  }

  if (!ready) return <div className="shell"><p className="muted">Lade …</p></div>;

  return (
    <>
      <nav className="nav" aria-label="Bereiche">
        {TABS.map(([k, l, ic]) => (
          <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => { setTab(k); window.scrollTo(0, 0); }}>
            <Icon name={ic} /><span>{l}</span>
          </button>
        ))}
      </nav>
      <main className="shell">
        <div className="top"><h1>Haushaltsplaner</h1></div>
        {inboxNew > 0 && tab !== 'archive' && (
          <div className="banner info" style={{ marginBottom: 14 }}>
            {inboxNew} neue Datei(en) in der Inbox. <button className="btn small" style={{ marginLeft: 8 }} onClick={() => { setTab('archive'); setInboxNew(0); }}>Ansehen</button>
          </div>
        )}
        {tab === 'month' && <MonthView ym={ym} setYm={setYm} onEdit={tx => setEditor({ tx })} onReport={() => makeReport({ from: `${ym}-01`, to: `${ym}-${String(lastDay(ym)).padStart(2, '0')}` })} />}
        {tab === 'year' && <YearView year={year} setYear={setYear} openMonth={m => { setYm(m); setTab('month'); }} />}
        {tab === 'fix' && <RecurringView onNew={() => setEditor({})} toast={toast} />}
        {tab === 'archive' && <ArchiveView onReport={makeReport} onFile={openFile} toast={toast} inboxTick={inboxTick} />}
        {tab === 'cats' && <CategoriesView toast={toast} />}
      </main>
      {(tab === 'month' || tab === 'fix') && !editor && !plan && (
        <button className="fab" aria-label="Neue Buchung" onClick={() => setEditor({})}><Icon name="plus" /></button>
      )}
      {editor && <TxSheet tx={editor.tx} defaultDate={!editor.tx && ym !== ymOf() ? `${ym}-01` : undefined} onClose={() => setEditor(null)} toast={toast} />}
      {plan && <ImportSheet plan={plan.plan} onClose={() => setPlan(null)} onDone={async msg => {
        if (plan.inbox) { try { await archiveInboxFile(plan.inbox); } catch { /* egal */ } }
        setPlan(null); toast(msg); setInboxTick(x => x + 1);
      }} />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
