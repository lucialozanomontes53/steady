import { FixedExpense } from '../models/finance.models';
import {
  addDays,
  addMonths,
  chargeDateIn,
  chargeDatesIn,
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
  repeat: null,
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

  it('el periodo se nombra por el mes en que se cobra', () => {
    expect(periodRange('2026-12', 5)).toEqual({ first: '2026-12-05', last: '2027-01-04' });
    expect(periodRange('2026-12', 20)).toEqual({ first: '2026-12-20', last: '2027-01-19' });
    expect(periodOf('2027-01-19', 20)).toBe('2026-12');
    expect(periodOf('2027-01-20', 20)).toBe('2027-01');
  });

  it('con día 31 se ajusta a los meses cortos', () => {
    expect(periodRange('2026-02', 31)).toEqual({ first: '2026-02-28', last: '2026-03-30' });
    expect(periodOf('2026-02-28', 31)).toBe('2026-02');
    expect(periodOf('2026-02-27', 31)).toBe('2026-01');
  });

  it('cargos en un rango que cruza dos meses', () => {
    const e = {
      id: 'a',
      name: 'Gym',
      amountCents: 1,
      chargeDay: 1,
      periodicity: 'monthly',
      anchorMonth: 1,
      repeat: null,
      active: true,
      reminderDays: null,
      color: 'sand',
    } as const;
    expect(chargesInRange([e], '2026-11-28', '2026-12-27').map((c) => c.date)).toEqual([
      '2026-12-01',
    ]);
  });

  describe('repetición personalizada', () => {
    const custom = (repeat: Partial<NonNullable<FixedExpense['repeat']>>) =>
      expense({
        periodicity: 'custom',
        repeat: { every: 3, unit: 'week', start: '2026-12-02', end: null, ...repeat },
      });

    it('cada 3 semanas: varias fechas en un mes y ninguna antes del inicio', () => {
      const pelu = custom({});
      expect(chargeDatesIn(pelu, 2026, 11)).toEqual([]);
      expect(chargeDatesIn(pelu, 2026, 12)).toEqual(['2026-12-02', '2026-12-23']);
      expect(chargeDatesIn(pelu, 2027, 1)).toEqual(['2027-01-13']);
      expect(chargeDatesIn(custom({ every: 1 }), 2026, 12)).toEqual([
        '2026-12-02',
        '2026-12-09',
        '2026-12-16',
        '2026-12-23',
        '2026-12-30',
      ]);
    });

    it('respeta la fecha de fin (incluida)', () => {
      const e = custom({ unit: 'day', every: 10, start: '2026-12-01', end: '2026-12-21' });
      expect(chargeDatesIn(e, 2026, 12)).toEqual(['2026-12-01', '2026-12-11', '2026-12-21']);
      expect(chargeDatesIn(e, 2027, 1)).toEqual([]);
      expect(nextChargeDate(e, '2026-12-22')).toBeNull();
    });

    it('cada N meses repite el día de inicio y lo ajusta en meses cortos', () => {
      const e = custom({ unit: 'month', every: 2, start: '2026-08-31' });
      expect(chargeDatesIn(e, 2026, 9)).toEqual([]);
      expect(chargeDatesIn(e, 2026, 10)).toEqual(['2026-10-31']);
      expect(chargeDatesIn(e, 2027, 2)).toEqual(['2027-02-28']);
      const y = custom({ unit: 'year', every: 2, start: '2025-03-10' });
      expect(chargeDatesIn(y, 2026, 3)).toEqual([]);
      expect(chargeDatesIn(y, 2027, 3)).toEqual(['2027-03-10']);
    });

    it('próximo cargo: el inicio si aún no ha llegado, si no la siguiente repetición', () => {
      const pelu = custom({});
      expect(nextChargeDate(pelu, '2026-11-20')).toBe('2026-12-02');
      expect(nextChargeDate(pelu, '2026-12-03')).toBe('2026-12-23');
      expect(nextChargeDate(pelu, '2026-12-23')).toBe('2026-12-23');
      expect(nextChargeDate(custom({ unit: 'year', every: 3 }), '2027-01-01')).toBe('2029-12-02');
    });

    it('entra en un periodo de cobro a cobro tantas veces como caiga', () => {
      const pelu = custom({ every: 2, start: '2026-11-25' });
      expect(chargesInRange([pelu], '2026-11-28', '2026-12-27').map((c) => c.date)).toEqual([
        '2026-12-09',
        '2026-12-23',
      ]);
    });
  });
});

