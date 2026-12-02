const formatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  // En es-ES Intl no agrupa números de 4 cifras (2100 €); forzamos 2.100 €.
  useGrouping: 'always',
});

const roundFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  useGrouping: 'always',
});

export function formatCents(cents: number): string {
  return formatter.format(cents / 100);
}

/** Sin céntimos ("4.200 €"): para previsiones y totales grandes. */
export function formatRoundCents(cents: number): string {
  return roundFormatter.format(Math.round(cents / 100));
}

/** Convierte euros (lo que escribe el usuario) a céntimos enteros. */
export function eurosToCents(euros: number): number {
  return Number.isFinite(euros) ? Math.round(euros * 100) : 0;
}

export function centsToEuros(cents: number): number {
  return cents / 100;
}

/**
 * Interpreta lo que escribe el usuario ("12,50", "1.200", "1200.5") y devuelve céntimos.
 * Devuelve `null` si no es un importe válido (>= 0).
 */
export function parseEuroInput(text: string): number | null {
  let clean = text.replace(/[€\s]/g, '');
  if (!clean) return null;
  if (clean.includes(',')) {
    // Formato español: los puntos son miles y la coma, decimales.
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) {
    // "1.200" sin coma: puntos de miles.
    clean = clean.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  return eurosToCents(Number(clean));
}

/** Céntimos → texto editable sin símbolo ("1200,50"). */
export function centsToInput(cents: number): string {
  return cents ? (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, '') : '';
}
