import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { byCategory, totals } from '../domain/summary';
import { eur, num } from '../domain/money';
import { MONTHS_LONG, MONTHS_SHORT, pad } from '../domain/dates';
import { Icon } from './common';

export function YearView({ year, setYear, openMonth }: { year: number; setYear: (y: number) => void; openMonth: (ym: string) => void }) {
  const txs = useLiveQuery(() => db.transactions.where('date').between(`${year}-01-01`, `${year}-12-31`, true, true).toArray(), [year]) ?? [];
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`);
  const per = months.map(ym => totals(txs.filter(t => t.date.startsWith(ym))));
  const all = totals(txs);
  const cats = byCategory(txs);
  return (
    <div className="stack">
      <div className="monthbar">
        <button className="iconbtn" onClick={() => setYear(year - 1)} aria-label="Vorheriges Jahr"><Icon name="left" /></button>
        <h2>Jahr {year}</h2>
        <button className="iconbtn" onClick={() => setYear(year + 1)} aria-label="Nächstes Jahr"><Icon name="right" /></button>
      </div>
      <div className="tiles three">
        <div className="tile hero"><div className="lbl">{all.free >= 0 ? 'Frei verfügbar im Jahr' : 'Minus im Jahr'}</div><div className="val">{all.free >= 0 ? '+' : '−'}{eur(Math.abs(all.free))}</div></div>
        <div className="tile"><div className="lbl">Einnahmen</div><div className="val pos">{eur(all.income)}</div></div>
        <div className="tile"><div className="lbl">Ausgaben</div><div className="val neg">{eur(all.expense)}</div></div>
        <div className="tile"><div className="lbl">Sparen</div><div className="val sv">{eur(all.saving)}</div><div className="s">Sparquote {all.rate === null ? '–' : Math.round(all.rate * 100) + ' %'}</div></div>
      </div>
      <div className="panel">
        <h2>Pro Monat</h2>
        <Chart per={per} />
      </div>
      <div className="panel">
        <h2>Monat für Monat</h2>
        <p className="sub">Monat antippen, um ihn zu öffnen.</p>
        <div className="scroll">
          <table className="t">
            <thead><tr><th>Monat</th><th>Einnahmen</th><th>Ausgaben</th><th>Sparen</th><th>Frei</th></tr></thead>
            <tbody>
              {per.map((p, i) => {
                const none = !p.income && !p.expense && !p.saving;
                return (
                  <tr key={i} className="click" onClick={() => openMonth(months[i])}>
                    <td>{MONTHS_LONG[i]}</td>
                    <td className="num pos">{none ? '–' : num(p.income)}</td>
                    <td className="num neg">{none ? '–' : num(p.expense)}</td>
                    <td className="num sv">{none ? '–' : num(p.saving)}</td>
                    <td className={'num ' + (p.free >= 0 ? 'pos' : 'neg')} style={{ fontWeight: 600 }}>{none ? '–' : (p.free >= 0 ? '+' : '−') + num(Math.abs(p.free))}</td>
                  </tr>
                );
              })}
              <tr className="sum"><td>Summe</td><td className="num">{num(all.income)}</td><td className="num">{num(all.expense)}</td><td className="num">{num(all.saving)}</td><td className={'num ' + (all.free >= 0 ? 'pos' : 'neg')}>{(all.free >= 0 ? '+' : '−') + num(Math.abs(all.free))}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <h2>Kategorien im Jahr</h2>
        {cats.length === 0 ? <div className="empty">Keine Ausgaben in {year}.</div> :
          cats.map(c => <div className="kv" key={c.type + c.category}><span>{c.category}{c.type === 'save' && <span className="sv" style={{ fontSize: 11 }}> · Sparen</span>}</span><span className="num">{eur(c.amount)} <span className="muted">· Ø {eur(Math.round(c.amount / 12))}/Monat</span></span></div>)}
      </div>
    </div>
  );
}

function Chart({ per }: { per: ReturnType<typeof totals>[] }) {
  const W = 640, H = 200, L = 44, B = 22, T = 8;
  const max = Math.max(10000, ...per.map(p => Math.max(p.income, p.expense + p.saving)));
  const step = niceStep(max / 4), top = step * 4, ph = H - T - B, gw = (W - L) / 12, bw = gw * 0.32;
  const y = (v: number) => T + ph - (v / top) * ph;
  return (
    <div className="scroll"><svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 480 }} role="img" aria-label="Einnahmen und Ausgaben pro Monat">
      {[0, 1, 2, 3, 4].map(i => <g key={i}><line className="ax" x1={L} x2={W} y1={y(step * i)} y2={y(step * i)} /><text x={L - 6} y={y(step * i) + 3} textAnchor="end">{step * i >= 100000 ? (step * i / 100000).toLocaleString('de-DE') + 'k' : Math.round(step * i / 100)}</text></g>)}
      {per.map((p, m) => {
        const x = L + gw * m + gw * 0.15;
        return (<g key={m}>
          <rect className="bi" x={x} y={y(p.income)} width={bw} height={T + ph - y(p.income)} rx={1}><title>{MONTHS_LONG[m]}: Einnahmen {eur(p.income)}</title></rect>
          <rect className="bo" x={x + bw + 2} y={y(p.expense + p.saving)} width={bw} height={T + ph - y(p.expense + p.saving)} rx={1}><title>{MONTHS_LONG[m]}: Ausgaben inkl. Sparen {eur(p.expense + p.saving)}</title></rect>
          <rect className="bs" x={x + bw + 2} y={y(p.saving)} width={bw} height={T + ph - y(p.saving)} rx={1}><title>davon Sparen {eur(p.saving)}</title></rect>
          <text x={L + gw * m + gw / 2} y={H - 6} textAnchor="middle">{MONTHS_SHORT[m]}</text>
        </g>);
      })}
    </svg>
    <div className="row" style={{ fontSize: 12, color: 'var(--muted)', gap: 14 }}><span><span className="pos">■</span> Einnahmen</span><span><span className="neg">■</span> Ausgaben</span><span><span className="sv">■</span> davon Sparen</span></div>
    </div>
  );
}
function niceStep(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1))));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p;
  return 10 * p;
}
