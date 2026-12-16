export const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

export const pad = (n: number) => (n < 10 ? '0' : '') + n;
export function todayISO(d = new Date()): string { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function ymOf(d = new Date()): string { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
export function ymAdd(ym: string, n: number): string {
  let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return `${y}-${pad(m + 1)}`;
}
export function ymLabel(ym: string): string { return `${MONTHS_LONG[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`; }
export function fmtDate(iso: string): string { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; }
export function lastDay(ym: string): number { return new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate(); }
export function monthRange(ym: string): { from: string; to: string } { return { from: `${ym}-01`, to: `${ym}-${pad(lastDay(ym))}` }; }
/** „31.12.2026“ → „2026-12-31“ */
export function parseDE(s: string): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim());
  return m ? `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}` : null;
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}
