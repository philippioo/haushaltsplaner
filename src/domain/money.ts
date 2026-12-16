const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

/** Cent → „1.234,56 €“ */
export function eur(cents: number): string {
  return EUR.format(cents / 100);
}

/** Cent → „1.234,56“ (ohne Währung) */
export function num(cents: number): string {
  return (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** „12,50“, „1.234,56 €“, „12.5“ → Cent. Ungültig → NaN. */
export function parseCents(input: string): number {
  let s = String(input).replace(/[\s€]/g, '').replace(/^[+-]/, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = Number(s);
  if (!isFinite(v) || v <= 0) return NaN;
  return Math.round(v * 100);
}
