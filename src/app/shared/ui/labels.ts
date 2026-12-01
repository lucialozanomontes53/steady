import {
  ExpenseColor,
  FixedExpense,
  Periodicity,
  PurchasePriority,
  SpendCategory,
} from '../../core/models/finance.models';
import { monthName } from '../../core/utils/date.utils';

export const PERIODICITY_LABEL: Record<Periodicity, string> = {
  monthly: 'Mensual',
  quarterly: 'Trimestral',
  yearly: 'Anual',
};

/** "Mensual · día 5", "Anual · día 1, mar". */
export function scheduleLabel(e: FixedExpense): string {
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
