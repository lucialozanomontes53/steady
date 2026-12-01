import {
  DEFAULT_EXPENSE_COLOR,
  EXPENSE_COLORS,
  SCHEMA_VERSION,
  SteadyData,
} from '../models/finance.models';
import { monthKeyOf } from '../utils/date.utils';

/** Estado inicial de una instalación nueva. */
export function createDefaultData(today: string): SteadyData {
  return {
    schemaVersion: SCHEMA_VERSION,
    salaryCents: 0,
    fixedExpenses: [],
    savings: { mode: 'percent', percent: 10, amountCents: 0 },
    settings: { defaultReminderDays: 3, notificationsEnabled: false },
    currentMonth: { period: monthKeyOf(today), leisure: [], paidCharges: [] },
    history: [],
    receivables: [],
    purchases: [],
  };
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
      paidCharges: Array.isArray(data.currentMonth?.paidCharges)
        ? data.currentMonth.paidCharges
        : [],
    },
    fixedExpenses: Array.isArray(data.fixedExpenses)
      ? data.fixedExpenses.map((e) => ({
          ...e,
          color: EXPENSE_COLORS.includes(e.color) ? e.color : DEFAULT_EXPENSE_COLOR,
        }))
      : [],
    history: Array.isArray(data.history)
      ? data.history.map((h) => ({ ...h, charges: Array.isArray(h.charges) ? h.charges : [] }))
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
    schemaVersion: SCHEMA_VERSION,
  };
}
