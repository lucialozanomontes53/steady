import {
  DEFAULT_EXPENSE_COLOR,
  DEFAULT_SPEND_CATEGORY,
  LeisureExpense,
  SPEND_CATEGORIES,
  EXPENSE_COLORS,
  FixedExpense,
  REPEAT_UNITS,
  SCHEMA_VERSION,
  SteadyData,
} from '../models/finance.models';
import { monthKeyOf } from '../utils/date.utils';

/** Estado inicial de una instalación nueva. */
export function createDefaultData(today: string): SteadyData {
  return {
    schemaVersion: SCHEMA_VERSION,
    salaryCents: 0,
    salaryDay: null,
    fixedExpenses: [],
    savings: { mode: 'percent', percent: 10, amountCents: 0 },
    settings: { defaultReminderDays: 3, notificationsEnabled: false, setAsideToSavings: true },
    currentMonth: {
      period: monthKeyOf(today),
      salaryReceivedOn: null,
      incomes: [],
      leisure: [],
      paidCharges: [],
    },
    history: [],
    receivables: [],
    purchases: [],
    savingsMovements: [],
  };
}

/** Gastos puntuales: los antiguos no traen categoría (eran todos de ocio). */
function normalizeSpends(list: unknown): LeisureExpense[] {
  return Array.isArray(list)
    ? (list as LeisureExpense[]).map((l) => ({
        ...l,
        category: SPEND_CATEGORIES.includes(l.category) ? l.category : DEFAULT_SPEND_CATEGORY,
      }))
    : [];
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Repetición personalizada de un gasto fijo. Los gastos guardados antes de existir no
 * la traen (`null`); si una personalizada llega rota, pasa a mensual para no perderla.
 */
function normalizeRepeat(e: FixedExpense): Pick<FixedExpense, 'periodicity' | 'repeat'> {
  const r = e.repeat;
  const valid =
    !!r &&
    Number.isInteger(r.every) &&
    r.every >= 1 &&
    REPEAT_UNITS.includes(r.unit) &&
    typeof r.start === 'string' &&
    ISO_DATE.test(r.start) &&
    (r.end == null || (typeof r.end === 'string' && ISO_DATE.test(r.end)));
  if (e.periodicity === 'custom') {
    return valid
      ? { periodicity: 'custom', repeat: { ...r!, end: r!.end ?? null } }
      : { periodicity: 'monthly', repeat: null };
  }
  return { periodicity: e.periodicity, repeat: null };
}

function validDay(day: unknown): number | null {
  return typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
}

/**
 * Normaliza datos leídos de fuera (localStorage, import JSON, servidor):
 * rellena campos que falten con valores por defecto. Aquí irán las migraciones
 * cuando `schemaVersion` suba.
 */
export function normalizeData(raw: unknown, today: string): SteadyData | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<SteadyData>;
  if (data.schemaVersion !== SCHEMA_VERSION) return null;
  const defaults = createDefaultData(today);
  return {
    ...defaults,
    ...data,
    savings: { ...defaults.savings, ...data.savings },
    settings: { ...defaults.settings, ...data.settings },
    currentMonth: {
      ...defaults.currentMonth,
      ...data.currentMonth,
      salaryReceivedOn: data.currentMonth?.salaryReceivedOn ?? null,
      incomes: Array.isArray(data.currentMonth?.incomes) ? data.currentMonth.incomes : [],
      leisure: normalizeSpends(data.currentMonth?.leisure),
      paidCharges: Array.isArray(data.currentMonth?.paidCharges)
        ? data.currentMonth.paidCharges
        : [],
    },
    salaryDay: validDay(data.salaryDay),
    fixedExpenses: Array.isArray(data.fixedExpenses)
      ? data.fixedExpenses.map((e) => ({
          ...e,
          color: EXPENSE_COLORS.includes(e.color) ? e.color : DEFAULT_EXPENSE_COLOR,
          ...normalizeRepeat(e),
        }))
      : [],
    history: Array.isArray(data.history)
      ? data.history.map((h) => ({
          ...h,
          leisure: normalizeSpends(h.leisure),
          charges: Array.isArray(h.charges) ? h.charges : [],
          first: h.first ?? null,
          last: h.last ?? null,
          salaryReceivedOn: h.salaryReceivedOn ?? null,
          incomes: Array.isArray(h.incomes) ? h.incomes : [],
          extraIncomeCents: h.extraIncomeCents ?? 0,
        }))
      : [],
    // Añadido después de la v1 del esquema: los datos antiguos no lo traen.
    receivables: Array.isArray(data.receivables)
      ? data.receivables.map((r) => ({
          ...r,
          dueDate: r.dueDate ?? null,
          payments: Array.isArray(r.payments) ? r.payments : [],
        }))
      : [],
    purchases: Array.isArray(data.purchases)
      ? data.purchases.map((p) => ({
          ...p,
          url: p.url ?? null,
          note: p.note ?? '',
          priority: p.priority ?? 'normal',
          addedOn: p.addedOn ?? today,
          purchasedOn: p.purchasedOn ?? null,
          leisureId: p.leisureId ?? null,
        }))
      : [],
    savingsMovements: Array.isArray(data.savingsMovements)
      ? data.savingsMovements.map((m) => ({
          ...m,
          kind: m.kind ?? 'manual',
          note: m.note ?? '',
          period: m.period ?? null,
          use: m.use ?? null,
          incomeId: m.incomeId ?? null,
          purchaseId: m.purchaseId ?? null,
        }))
      : [],
    schemaVersion: SCHEMA_VERSION,
  };
}
