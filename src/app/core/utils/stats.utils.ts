import { LeisureExpense, MonthKey, MonthSnapshot, SpendCategory } from '../models/finance.models';
import { addMonths, monthKey, parseMonthKey } from './date.utils';

/**
 * Estadísticas y previsión de ahorro. Funciones puras: reciben los meses ya cerrados
 * (historial) y el mes abierto, y devuelven números listos para pintar.
 *
 * «Ahorro» aquí es lo que de verdad no se gastó: lo apartado (regla de ahorro) más lo que
 * sobró del ocio (o menos lo que se pasó). Es decir, ingresos − fijos − gastos del mes.
 */

export interface CategoryTotal {
  category: SpendCategory;
  cents: number;
}

export interface MonthStat {
  period: MonthKey;
  /** Mes abierto: sus números aún pueden cambiar. */
  open: boolean;
  salaryCents: number;
  extraCents: number;
  incomeCents: number;
  fixedCents: number;
  /** Ahorro apartado según la regla (% o €). */
  setAsideCents: number;
  /** Gastos puntuales del mes. */
  spentCents: number;
  /** Lo que sobró del ocio (negativo si se pasó). */
  leftoverCents: number;
  /** Ahorro real: apartado + sobrante = ingresos − fijos − gastos. */
  savedCents: number;
  byCategory: CategoryTotal[];
}

/** Totales por categoría, de más a menos (solo las que tienen algo). */
export function totalsByCategory(items: readonly LeisureExpense[]): CategoryTotal[] {
  const totals = new Map<SpendCategory, number>();
  for (const l of items) totals.set(l.category, (totals.get(l.category) ?? 0) + l.amountCents);
  return [...totals]
    .map(([category, cents]) => ({ category, cents }))
    .sort((a, b) => b.cents - a.cents);
}

export interface MonthFigures {
  period: MonthKey;
  salaryCents: number;
  extraCents: number;
  fixedCents: number;
  setAsideCents: number;
  leisure: readonly LeisureExpense[];
}

export function monthStat(m: MonthFigures, open: boolean): MonthStat {
  const incomeCents = m.salaryCents + m.extraCents;
  const spentCents = m.leisure.reduce((sum, l) => sum + l.amountCents, 0);
  const savedCents = incomeCents - m.fixedCents - spentCents;
  return {
    period: m.period,
    open,
    salaryCents: m.salaryCents,
    extraCents: m.extraCents,
    incomeCents,
    fixedCents: m.fixedCents,
    setAsideCents: m.setAsideCents,
    spentCents,
    leftoverCents: savedCents - m.setAsideCents,
    savedCents,
    byCategory: totalsByCategory(m.leisure),
  };
}

export function snapshotStat(h: MonthSnapshot): MonthStat {
  return monthStat(
    {
      period: h.period,
      salaryCents: h.salaryCents,
      extraCents: h.extraIncomeCents,
      fixedCents: h.fixedCents,
      setAsideCents: h.savingsCents,
      leisure: h.leisure,
    },
    false,
  );
}

/** Todos los meses (cerrados + el abierto), del más antiguo al más reciente. */
export function allMonthStats(history: readonly MonthSnapshot[], current: MonthStat): MonthStat[] {
  const closed = history.filter((h) => h.period !== current.period).map(snapshotStat);
  return [...closed, current].sort((a, b) => a.period.localeCompare(b.period));
}

// -----------------------------------------------------------------------------
// Comparación
// -----------------------------------------------------------------------------

export interface Delta {
  cents: number;
  /** Variación en % respecto al anterior; `null` si el anterior era 0. */
  percent: number | null;
}

export function delta(now: number, before: number): Delta {
  return {
    cents: now - before,
    percent: before !== 0 ? Math.round(((now - before) / Math.abs(before)) * 100) : null,
  };
}

/** Parte de los ingresos que se ahorró (0-100, redondeado); `null` sin ingresos. */
export function savingsRate(savedCents: number, incomeCents: number): number | null {
  return incomeCents > 0 ? Math.round((savedCents / incomeCents) * 100) : null;
}

// -----------------------------------------------------------------------------
// Año
// -----------------------------------------------------------------------------

export interface YearStat {
  year: number;
  /** Doce huecos (enero..diciembre); `null` en meses sin datos. */
  months: (MonthStat | null)[];
  monthsWithData: number;
  incomeCents: number;
  fixedCents: number;
  spentCents: number;
  savedCents: number;
  setAsideCents: number;
  byCategory: CategoryTotal[];
  /** Incluye el mes abierto (números provisionales). */
  includesOpen: boolean;
}

export function yearsOf(stats: readonly MonthStat[]): number[] {
  return [...new Set(stats.map((s) => parseMonthKey(s.period).year))].sort((a, b) => a - b);
}

export function yearStat(stats: readonly MonthStat[], year: number): YearStat {
  const months: (MonthStat | null)[] = Array.from({ length: 12 }, () => null);
  for (const s of stats) {
    const p = parseMonthKey(s.period);
    if (p.year === year) months[p.month - 1] = s;
  }
  const present = months.filter((m): m is MonthStat => m !== null);
  const sum = (pick: (m: MonthStat) => number) => present.reduce((t, m) => t + pick(m), 0);
  const categories = new Map<SpendCategory, number>();
  for (const m of present) {
    for (const c of m.byCategory)
      categories.set(c.category, (categories.get(c.category) ?? 0) + c.cents);
  }
  return {
    year,
    months,
    monthsWithData: present.length,
    incomeCents: sum((m) => m.incomeCents),
    fixedCents: sum((m) => m.fixedCents),
    spentCents: sum((m) => m.spentCents),
    savedCents: sum((m) => m.savedCents),
    setAsideCents: sum((m) => m.setAsideCents),
    byCategory: [...categories]
      .map(([category, cents]) => ({ category, cents }))
      .sort((a, b) => b.cents - a.cents),
    includesOpen: present.some((m) => m.open),
  };
}

// -----------------------------------------------------------------------------
// Previsión
// -----------------------------------------------------------------------------

/** Cuántos meses cerrados (los más recientes) cuentan para el ritmo. */
export const RHYTHM_MONTHS = 6;

export interface Rhythm {
  /** Ahorro medio al mes. */
  monthlyCents: number;
  /** `history`: media de los últimos meses cerrados; `plan`: solo la regla de ahorro. */
  basis: 'history' | 'plan';
  /** Meses que entran en la media (0 si es el plan). */
  months: number;
}

/**
 * Ritmo de ahorro: media del ahorro real de los últimos meses cerrados. Sin meses
 * cerrados, lo que se aparta cada mes según el plan.
 */
export function savingsRhythm(stats: readonly MonthStat[], planCents: number): Rhythm {
  const closed = stats.filter((s) => !s.open).slice(-RHYTHM_MONTHS);
  if (!closed.length) return { monthlyCents: planCents, basis: 'plan', months: 0 };
  const total = closed.reduce((sum, s) => sum + s.savedCents, 0);
  return {
    monthlyCents: Math.round(total / closed.length),
    basis: 'history',
    months: closed.length,
  };
}

export interface ProjectionPoint {
  period: MonthKey;
  /** Acumulado al terminar ese mes (sin el extra). */
  baseCents: number;
  /** Lo que se añade con el ahorro extra, acumulado. */
  extraCents: number;
}

/**
 * Acumulado mes a mes durante los próximos `months` meses, empezando por el abierto.
 * `extraCents` es el ahorro adicional al mes de la simulación «¿y si ahorras más?».
 */
export function projectMonths(
  from: MonthKey,
  monthlyCents: number,
  extraCents = 0,
  months = 12,
): ProjectionPoint[] {
  const start = parseMonthKey(from);
  return Array.from({ length: months }, (_, i) => {
    const { year, month } = addMonths(start.year, start.month, i);
    return {
      period: monthKey(year, month),
      baseCents: monthlyCents * (i + 1),
      extraCents: extraCents * (i + 1),
    };
  });
}

export interface YearEnd {
  year: number;
  /** Ahorro real de los meses ya cerrados de ese año. */
  soFarCents: number;
  /** Meses que faltan contando el abierto. */
  monthsLeft: number;
  /** Lo que habrá a 31 de diciembre siguiendo el ritmo. */
  totalCents: number;
}

/** Ahorro previsto a fin del año del mes abierto: lo cerrado + los meses que quedan al ritmo. */
export function projectYearEnd(
  stats: readonly MonthStat[],
  current: MonthKey,
  monthlyCents: number,
): YearEnd {
  const { year, month } = parseMonthKey(current);
  const soFarCents = stats
    .filter((s) => !s.open && parseMonthKey(s.period).year === year && s.period < current)
    .reduce((sum, s) => sum + s.savedCents, 0);
  const monthsLeft = 12 - month + 1;
  return { year, soFarCents, monthsLeft, totalCents: soFarCents + monthsLeft * monthlyCents };
}
