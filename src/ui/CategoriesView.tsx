import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db/schema';
import { addCategory, saveCategory } from '../db/repo';
import type { Category, TxType } from '../domain/types';
import { TypeSeg } from './common';

export function CategoriesView({ toast }: { toast: (s: string) => void }) {
  const [type, setType] = useState<TxType>('out');
  const [name, setName] = useState('');
  const cats = useLiveQuery(() => db.categories.orderBy('order').toArray(), []) ?? [];
  const list = cats.filter(c => c.type === type);
  return (
    <div className="stack">
      <div className="panel">
        <h2>Kategorien &amp; Stichwörter</h2>
        <p className="sub">Enthält die Beschreibung eines der Stichwörter, wird die Kategorie automatisch vorgeschlagen.</p>
        <TypeSeg value={type} onChange={setType} />
        <form className="row" style={{ marginTop: 12 }} onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; if (list.some(c => c.name.toLowerCase() === name.trim().toLowerCase())) { toast('Gibt es schon'); return; } await addCategory(type, name); setName(''); toast('Kategorie angelegt'); }}>
          <input className="input" style={{ flex: 1 }} value={name} onChange={e => setName(e.target.value)} placeholder="Neue Kategorie" aria-label="Neue Kategorie" />
          <button className="btn primary" type="submit">Hinzufügen</button>
        </form>
      </div>
      <div className="panel">
        {list.map(c => <CatRow key={c.id} c={c} toast={toast} />)}
      </div>
    </div>
  );
}

function CatRow({ c, toast }: { c: Category; toast: (s: string) => void }) {
  const [name, setName] = useState(c.name);
  const [kw, setKw] = useState(c.keywords);
  const dirty = name.trim() !== c.name || kw !== c.keywords;
  return (
    <div style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', opacity: c.archived ? 0.55 : 1 }}>
      <div className="row">
        <input className="input" style={{ flex: 1, fontWeight: 600 }} value={name} onChange={e => setName(e.target.value)} aria-label="Name" />
        <button className="btn small" onClick={async () => { await saveCategory({ ...c, archived: !c.archived }); toast(c.archived ? 'Wieder aktiv' : 'Ausgeblendet'); }}>{c.archived ? 'Einblenden' : 'Ausblenden'}</button>
      </div>
      <input className="input" style={{ marginTop: 6, fontSize: 14 }} value={kw} onChange={e => setKw(e.target.value)} placeholder="Stichwörter, mit Komma getrennt" aria-label={`Stichwörter für ${c.name}`} />
      {dirty && <button className="btn small primary" style={{ marginTop: 6 }} onClick={async () => { if (!name.trim()) return; await saveCategory({ ...c, name: name.trim(), keywords: kw }, c.name); toast(name.trim() !== c.name ? 'Umbenannt – alle Buchungen angepasst' : 'Gespeichert'); }}>Speichern</button>}
    </div>
  );
}
