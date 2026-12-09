import {
  ExpenseColor,
  FixedExpense,
  Periodicity,
  PurchasePriority,
  RepeatUnit,
  SpendCategory,
} from '../../core/models/finance.models';
import { monthName, parseIsoDate } from '../../core/utils/date.utils';

export const PERIODICITY_LABEL: Record<Periodicity, string> = {
  monthly: 'Mensual',
  quarterly: 'Trimestral',
  yearly: 'Anual',
  custom: 'Personalizada',
};

const UNIT_LABEL: Record<RepeatUnit, [singular: string, plural: string]> = {
  day: ['día', 'días'],
  week: ['semana', 'semanas'],
  month: ['mes', 'meses'],
  year: ['año', 'años'],
};

/** "Cada semana", "Cada 3 semanas". */
export function repeatLabel(every: number, unit: RepeatUnit): string {
  const [one, many] = UNIT_LABEL[unit];
  return every === 1 ? `Cada ${one}` : `Cada ${every} ${many}`;
}

/** Nombre de la unidad para el selector («semanas», o «semana» si es cada 1). */
export function unitLabel(unit: RepeatUnit, every: number): string {
  return UNIT_LABEL[unit][every === 1 ? 0 : 1];
}

const dayMonth = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "12 dic" (o "12 dic 2027" si no es de este año). */
function shortDay(iso: string, thisYear: number): string {
  const { year, month, day } = parseIsoDate(iso);
  const date = new Date(year, month - 1, day);
  return (year === thisYear ? dayMonth : dayMonthYear).format(date).replace('.', '');
}

/** "Mensual · día 5", "Anual · día 1, mar", "Cada 3 semanas · hasta 30 jun". */
export function scheduleLabel(e: FixedExpense, today?: string): string {
  if (e.periodicity === 'custom' && e.repeat) {
    const r = e.repeat;
    const thisYear = today ? parseIsoDate(today).year : new Date().getFullYear();
    const base = repeatLabel(r.every, r.unit);
    if (today && r.start > today) return `${base} · desde ${shortDay(r.start, thisYear)}`;
    if (r.end) return `${base} · hasta ${shortDay(r.end, thisYear)}`;
    return base;
  }
  const label = PERIODICITY_LABEL[e.periodicity];
  return e.periodicity === 'monthly'
    ? `${label} · día ${e.chargeDay}`
    : `${label} · día ${e.chargeDay}, ${monthName(e.anchorMonth).slice(0, 3)}`;
}

/** Nombre de cada color, para lectores de pantalla y el `title` del selector. */
export const COLOR_LABELS: Record<ExpenseColor, string> = {
  sand: 'Arena',
  orange: 'Naranja',
  red: 'Rojo',
  pink: 'Rosa',
  violet: 'Violeta',
  blue: 'Azul',
  teal: 'Turquesa',
  green: 'Verde',
  grey: 'Gris',
};

export function reminderLabel(days: number): string {
  if (days === 0) return 'El mismo día';
  if (days === 1) return '1 día antes';
  return `${days} días antes`;
}

/** Fecha límite de una deuda: "Vence hoy", "Vence en 3 días", "Venció hace 2 días". */
export function dueLabel(days: number): string {
  if (days === 0) return 'Vence hoy';
  if (days === 1) return 'Vence mañana';
  if (days > 1) return `Vence en ${days} días`;
  if (days === -1) return 'Venció ayer';
  return `Venció hace ${-days} días`;
}

/** "1 persona", "3 personas". */
export function peopleLabel(count: number): string {
  return count === 1 ? '1 persona' : `${count} personas`;
}

/** Prioridad de una compra, tal como se ve en la lista y en el formulario. */
export const PRIORITY_LABELS: Record<PurchasePriority, string> = {
  high: 'Alta',
  normal: 'Normal',
  low: 'Baja',
};

/** "1 cosa", "3 cosas". */
export function itemsLabel(count: number): string {
  return count === 1 ? '1 cosa' : `${count} cosas`;
}

/** Nombre y color de cada categoría de gasto puntual. */
export const CATEGORY_LABELS: Record<SpendCategory, string> = {
  leisure: 'Ocio',
  food: 'Comida',
  home: 'Casa',
  transport: 'Transporte',
  health: 'Salud',
  gifts: 'Regalos',
  shopping: 'Compras',
  other: 'Otros',
};

export const CATEGORY_COLORS: Record<SpendCategory, ExpenseColor> = {
  leisure: 'violet',
  food: 'green',
  home: 'orange',
  transport: 'blue',
  health: 'red',
  gifts: 'pink',
  shopping: 'teal',
  other: 'grey',
};
