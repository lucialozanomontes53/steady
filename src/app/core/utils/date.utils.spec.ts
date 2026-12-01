import { FixedExpense } from '../models/finance.models';
import {
  addDays,
  addMonths,
  chargeDateIn,
  chargesInMonth,
  chargesInRange,
  countdownLabel,
  diffDays,
  nextChargeDate,
  periodOf,
  periodRange,
} from './date.utils';

const expense = (over: Partial<FixedExpense> = {}): FixedExpense => ({
  id: 'x',
  name: 'Alquiler',
  amountCents: 80000,
  chargeDay: 5,
  periodicity: 'monthly',
  anchorMonth: 1,
  active: true,
  reminderDays: null,
  color: 'sand',
  ...over,
});

describe('date.utils', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('ajusta el día 31 al último día de meses cortos', () => {
    const e = expense({ chargeDay: 31 });
    expect(chargeDateIn(e, 2026, 2)).toBe('2026-02-28');
    expect(chargeDateIn(e, 2028, 2)).toBe('2028-02-29');
    expect(chargeDateIn(e, 2026, 4)).toBe('2026-04-30');
  });

  it('respeta la periodicidad trimestral y anual', () => {
    const q = expense({ periodicity: 'quarterly', anchorMonth: 2 });
    expect([1, 2, 5, 8, 11, 12].map((m) => chargeDateIn(q, 2026, m) !== null)).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    const y = expense({ periodicity: 'yearly', anchorMonth: 3 });
    expect(chargeDateIn(y, 2026, 3)).toBe('2026-03-05');
    expect(chargeDateIn(y, 2026, 4)).toBeNull();
  });

  it('calcula el próximo cargo, incluido hoy', () => {
    expect(nextChargeDate(expense(), '2026-11-05')).toBe('2026-11-05');
    expect(nextChargeDate(expense(), '2026-11-06')).toBe('2026-12-05');
    expect(nextChargeDate(expense({ periodicity: 'yearly', anchorMonth: 3 }), '2026-11-30')).toBe(
      '2027-03-05',
    );
  });

  it('cuenta días sin verse afectado por el cambio de hora', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
    expect(diffDays('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('genera etiquetas de cuenta atrás', () => {
    expect(countdownLabel(0)).toBe('Hoy');
    expect(countdownLabel(1)).toBe('Mañana');
    expect(countdownLabel(3)).toBe('En 3 días');
  });

  it('solo cuenta gastos activos en el mes', () => {
    const list = [expense({ id: 'a' }), expense({ id: 'b', active: false })];
    expect(chargesInMonth(list, 2026, 11).map((c) => c.expense.id)).toEqual(['a']);
  });

  it('suma meses cruzando de año', () => {
    expect(addMonths(2026, 11, 3)).toEqual({ year: 2027, month: 2 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('periodos de cobro', () => {
  it('con día 1 coinciden con el mes natural', () => {
    expect(periodRange('2026-02', 1)).toEqual({ first: '2026-02-01', last: '2026-02-28' });
    expect(periodOf('2026-02-15', 1)).toBe('2026-02');
  });

  it('con día 5 el periodo se nombra por el mes en que empieza', () => {
    expect(periodRange('2026-12', 5)).toEqual({ first: '2026-12-05', last: '2027-01-04' });
    expect(periodOf('2027-01-04', 5)).toBe('2026-12');
    expect(periodOf('2027-01-05', 5)).toBe('2027-01');
  });

  it('con día 28 o 31 se nombra por el mes siguiente y se ajusta a meses cortos', () => {
    expect(periodRange('2026-12', 28)).toEqual({ first: '2026-11-28', last: '2026-12-27' });
    expect(periodRange('2026-03', 31)).toEqual({ first: '2026-02-28', last: '2026-03-30' });
    expect(periodOf('2026-02-28', 31)).toBe('2026-03');
    expect(periodOf('2026-02-27', 31)).toBe('2026-02');
  });

  it('cargos en un rango que cruza dos meses', () => {
    const e = {
      id: 'a',
      name: 'Gym',
      amountCents: 1,
      chargeDay: 1,
      periodicity: 'monthly',
      anchorMonth: 1,
      active: true,
      reminderDays: null,
      color: 'sand',
    } as const;
    expect(chargesInRange([e], '2026-11-28', '2026-12-27').map((c) => c.date)).toEqual([
      '2026-12-01',
    ]);
  });
});
