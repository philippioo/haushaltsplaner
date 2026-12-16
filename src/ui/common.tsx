import { useEffect, type ReactNode } from 'react';
import type { TxType } from '../domain/types';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="scrim" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function TypeSeg({ value, onChange }: { value: TxType; onChange: (t: TxType) => void }) {
  const opts: Array<[TxType, string]> = [['out', 'Ausgabe'], ['in', 'Einnahme'], ['save', 'Sparen']];
  return (
    <div className="seg" role="group" aria-label="Art der Buchung">
      {opts.map(([v, l]) => <button key={v} type="button" className={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

const P: Record<string, string> = {
  month: 'M4 5h16v15H4zM4 9h16M9 3v4M15 3v4',
  year: 'M5 20V10M10 20V4M15 20v-7M20 20v-11',
  repeat: 'M4 9a6 6 0 0 1 10-4l2 2M20 15a6 6 0 0 1-10 4l-2-2M16 3v4h-4M8 21v-4h4',
  archive: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
  tags: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7'
};
export function Icon({ name }: { name: keyof typeof P | string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]} /></svg>;
}
