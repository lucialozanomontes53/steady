import { Charge, FixedExpense, IsoDate, MonthKey } from '../models/finance.models';

/**
 * Utilidades de fechas puras (sin estado), fáciles de testear.
 * Trabajan con fechas locales `YYYY-MM-DD` y meses 1-12.
 */

const pad = (n: number): string => String(n).padStart(2, '0');

export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function makeIsoDate(year: number, month: number, day: number): IsoDate {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseIsoDate(iso: IsoDate): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

export function monthKey(year: number, month: number): MonthKey {
  return `${year}-${pad(month)}`;
}

export function monthKeyOf(iso: IsoDate): MonthKey {
  return iso.slice(0, 7);
}

export function parseMonthKey(key: MonthKey): { year: number; month: number } {
  const [year, month] = key.split('-').map(Number);
  return { year, month };
}

/** Suma (o resta) meses a un mes dado. */
export function addMonths(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Suma (o resta) días a una fecha ISO. */
export function addDays(iso: IsoDate, delta: number): IsoDate {
  const { year, month, day } = parseIsoDate(iso);
  return toIsoDate(new Date(year, month - 1, day + delta));
}

/** Clave de un cargo concreto (gasto + fecha), la que se guarda en `paidCharges`. */
export function chargeKey(expenseId: string, date: IsoDate): string {
  return `${expenseId}@${date}`;
}

/** Días entre dos fechas ISO (b - a). Usa UTC para no verse afectado por el horario de verano. */
export function diffDays(a: IsoDate, b: IsoDate): number {
  const pa = parseIsoDate(a);
  const pb = parseIsoDate(b);
  const ms = Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day);
  return Math.round(ms / 86_400_000);
}

/** ¿Este gasto se cobra en el mes indicado según su periodicidad? */
export function isChargeMonth(expense: FixedExpense, month: number): boolean {
  switch (expense.periodicity) {
    case 'monthly':
      return true;
    case 'quarterly':
      return (((month - expense.anchorMonth) % 3) + 3) % 3 === 0;
    case 'yearly':
      return month === expense.anchorMonth;
  }
}

/** Fecha del cargo en un mes concreto (ajustando día 29-31 al último día del mes) o `null`. */
export function chargeDateIn(expense: FixedExpense, year: number, month: number): IsoDate | null {
  if (!isChargeMonth(expense, month)) return null;
  const day = Math.min(expense.chargeDay, daysInMonth(year, month));
  return makeIsoDate(year, month, day);
}

/** Próximo cargo en o después de `from`. Busca hasta 12 meses adelante (cubre los anuales). */
export function nextChargeDate(expense: FixedExpense, from: IsoDate): IsoDate | null {
  const { year, month } = parseIsoDate(from);
  for (let i = 0; i <= 12; i++) {
    const m = addMonths(year, month, i);
    const date = chargeDateIn(expense, m.year, m.month);
    if (date && date >= from) return date;
  }
  return null;
}

/** Cargos de los gastos activos que caen en un mes, ordenados por fecha. */
export function chargesInMonth(
  expenses: readonly FixedExpense[],
  year: number,
  month: number,
): Charge[] {
  return expenses
    .filter((e) => e.active)
    .flatMap((expense) => {
      const date = chargeDateIn(expense, year, month);
      return date ? [{ expense, date }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.expense.name.localeCompare(b.expense.name));
}

/** Cargos de los gastos activos que caen entre dos fechas (incluidas), ordenados por fecha. */
export function chargesInRange(
  expenses: readonly FixedExpense[],
  first: IsoDate,
  last: IsoDate,
): Charge[] {
  const from = parseIsoDate(first);
  const to = parseIsoDate(last);
  const months = (to.year - from.year) * 12 + (to.month - from.month);
  const charges: Charge[] = [];
  for (let i = 0; i <= months; i++) {
    const m = addMonths(from.year, from.month, i);
    charges.push(
      ...chargesInMonth(expenses, m.year, m.month).filter(
        (c) => c.date >= first && c.date <= last,
      ),
    );
  }
  return charges.sort(
    (a, b) => a.date.localeCompare(b.date) || a.expense.name.localeCompare(b.expense.name),
  );
}

// -----------------------------------------------------------------------------
// Periodos de cobro: el "mes" de Steady va de día de cobro a día de cobro.
// -----------------------------------------------------------------------------

/**
 * A partir de este día de cobro el periodo se nombra por el mes siguiente: quien cobra
 * el 28 de noviembre vive con ese dinero casi todo diciembre.
 */
const PAYDAY_NEXT_MONTH_FROM = 16;

/** Día de cobro en un mes concreto (29-31 se ajusta al último día del mes). */
export function paydayIn(payday: number, year: number, month: number): IsoDate {
  return makeIsoDate(year, month, Math.min(payday, daysInMonth(year, month)));
}

/**
 * Fechas del periodo que se nombra con `key` según el día de cobro: del día de cobro
 * al día anterior al siguiente cobro. Con día 1 (o sin día) coincide con el mes natural.
 */
export function periodRange(key: MonthKey, payday: number): { first: IsoDate; last: IsoDate } {
  const { year, month } = parseMonthKey(key);
  const start = payday >= PAYDAY_NEXT_MONTH_FROM ? addMonths(year, month, -1) : { year, month };
  const next = addMonths(start.year, start.month, 1);
  return {
    first: paydayIn(payday, start.year, start.month),
    last: addDays(paydayIn(payday, next.year, next.month), -1),
  };
}

/** Periodo (mes de Steady) al que pertenece una fecha según el día de cobro. */
export function periodOf(date: IsoDate, payday: number): MonthKey {
  const { year, month } = parseIsoDate(date);
  const start =
    date >= paydayIn(payday, year, month) ? { year, month } : addMonths(year, month, -1);
  const label =
    payday >= PAYDAY_NEXT_MONTH_FROM ? addMonths(start.year, start.month, 1) : start;
  return monthKey(label.year, label.month);
}

/** Periodo siguiente a `key`. */
export function nextPeriod(key: MonthKey): MonthKey {
  const { year, month } = parseMonthKey(key);
  const next = addMonths(year, month, 1);
  return monthKey(next.year, next.month);
}

/** Texto de cuenta atrás: "Hoy", "Mañana", "En 3 días". */
export function countdownLabel(daysLeft: number): string {
  if (daysLeft <= 0) return 'Hoy';
  if (daysLeft === 1) return 'Mañana';
  return `En ${daysLeft} días`;
}

const monthFormatter = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const monthNameFormatter = new Intl.DateTimeFormat('es-ES', { month: 'long' });
const shortDateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export function formatMonth(key: MonthKey): string {
  const { year, month } = parseMonthKey(key);
  return monthFormatter.format(new Date(year, month - 1, 1));
}

export function monthName(month: number): string {
  return monthNameFormatter.format(new Date(2000, month - 1, 1));
}

export function formatShortDate(iso: IsoDate): string {
  const { year, month, day } = parseIsoDate(iso);
  return shortDateFormatter.format(new Date(year, month - 1, day));
}
