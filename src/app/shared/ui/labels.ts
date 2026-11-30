import { FixedExpense, Periodicity } from '../../core/models/finance.models';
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

export function reminderLabel(days: number): string {
  if (days === 0) return 'El mismo día';
  if (days === 1) return '1 día antes';
  return `${days} días antes`;
}
