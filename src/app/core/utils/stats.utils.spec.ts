import { LeisureExpense, MonthSnapshot } from '../models/finance.models';
import {
  allMonthStats,
  delta,
  monthStat,
  projectMonths,
  projectYearEnd,
  savingsRate,
  savingsRhythm,
  yearStat,
  yearsOf,
} from './stats.utils';

const spend = (
  amountCents: number,
  category: LeisureExpense['category'] = 'leisure',
): LeisureExpense => ({
  id: `${category}-${amountCents}`,
  concept: 'x',
  amountCents,
  date: '2026-01-10',
  category,
});

const snapshot = (period: string, over: Partial<MonthSnapshot> = {}): MonthSnapshot => ({
  period,
  closedAt: '',
  salaryCents: 200000,
  fixedCents: 80000,
  savingsCents: 30000,
  leisureBudgetCents: 90000,
  leisureSpentCents: 0,
  leisure: [],
  first: null,
  last: null,
  salaryReceivedOn: null,
  incomes: [],
  extraIncomeCents: 0,
  charges: [],
  ...over,
});

const open = (period: string) =>
  monthStat(
    {
      period,
      salaryCents: 200000,
      extraCents: 0,
      fixedCents: 80000,
      setAsideCents: 30000,
      leisure: [],
    },
    true,
  );

describe('stats.utils', () => {
  it('calcula el ahorro real del mes: apartado + lo que sobró del ocio', () => {
    const s = monthStat(
      {
        period: '2026-01',
        salaryCents: 200000,
        extraCents: 10000,
        fixedCents: 80000,
        setAsideCents: 30000,
        leisure: [spend(50000), spend(20000, 'food'), spend(5000)],
      },
      false,
    );
    expect(s.incomeCents).toBe(210000);
    expect(s.spentCents).toBe(75000);
    expect(s.savedCents).toBe(55000);
    expect(s.leftoverCents).toBe(25000);
    expect(s.byCategory).toEqual([
      { category: 'leisure', cents: 55000 },
      { category: 'food', cents: 20000 },
    ]);
  });

  it('si se pasa del ocio, el sobrante es negativo y el ahorro baja', () => {
    const s = monthStat(
      {
        period: '2026-01',
        salaryCents: 100000,
        extraCents: 0,
        fixedCents: 50000,
        setAsideCents: 20000,
        leisure: [spend(40000)],
      },
      false,
    );
    expect(s.leftoverCents).toBe(-10000);
    expect(s.savedCents).toBe(10000);
  });

  it('junta historial y mes abierto en orden, sin duplicar el abierto', () => {
    const stats = allMonthStats(
      [snapshot('2026-02'), snapshot('2026-01'), snapshot('2026-03')],
      open('2026-03'),
    );
    expect(stats.map((s) => [s.period, s.open])).toEqual([
      ['2026-01', false],
      ['2026-02', false],
      ['2026-03', true],
    ]);
  });

  it('compara con el mes anterior', () => {
    expect(delta(12000, 10000)).toEqual({ cents: 2000, percent: 20 });
    expect(delta(5000, 0)).toEqual({ cents: 5000, percent: null });
    expect(savingsRate(50000, 200000)).toBe(25);
    expect(savingsRate(1, 0)).toBeNull();
  });

  it('resume un año con sus doce huecos y categorías', () => {
    const stats = allMonthStats(
      [
        snapshot('2025-12'),
        snapshot('2026-01', { leisure: [spend(10000), spend(3000, 'food')] }),
        snapshot('2026-03', { leisure: [spend(2000, 'food')] }),
      ],
      open('2026-04'),
    );
    expect(yearsOf(stats)).toEqual([2025, 2026]);
    const y = yearStat(stats, 2026);
    expect(y.months.map((m) => m?.period ?? null)).toEqual([
      '2026-01',
      null,
      '2026-03',
      '2026-04',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(y.monthsWithData).toBe(3);
    expect(y.incomeCents).toBe(600000);
    expect(y.spentCents).toBe(15000);
    expect(y.savedCents).toBe(600000 - 240000 - 15000);
    expect(y.byCategory).toEqual([
      { category: 'leisure', cents: 10000 },
      { category: 'food', cents: 5000 },
    ]);
    expect(y.includesOpen).toBe(true);
  });

  it('el ritmo es la media de los últimos 6 meses cerrados; sin ellos, el plan', () => {
    expect(savingsRhythm([open('2026-01')], 30000)).toEqual({
      monthlyCents: 30000,
      basis: 'plan',
      months: 0,
    });

    const history = Array.from({ length: 8 }, (_, i) =>
      snapshot(`2026-0${i + 1}`, { leisure: [spend(i < 2 ? 0 : 10000)] }),
    );
    // Los 6 últimos (mar-ago) gastan 100 €: ahorro real 1.200 − 100 = 1.100 €.
    const r = savingsRhythm(allMonthStats(history, open('2026-09')), 30000);
    expect(r).toEqual({ monthlyCents: 110000, basis: 'history', months: 6 });
  });

  it('proyecta los próximos 12 meses acumulando, con el extra aparte', () => {
    const points = projectMonths('2026-12', 50000, 10000);
    expect(points).toHaveLength(12);
    expect(points[0]).toEqual({ period: '2026-12', baseCents: 50000, extraCents: 10000 });
    expect(points[1].period).toBe('2027-01');
    expect(points[11]).toEqual({ period: '2027-11', baseCents: 600000, extraCents: 120000 });
  });

  it('a fin de año suma lo cerrado ese año y los meses que quedan al ritmo', () => {
    const stats = allMonthStats(
      [snapshot('2025-11'), snapshot('2026-09'), snapshot('2026-10')],
      open('2026-11'),
    );
    const end = projectYearEnd(stats, '2026-11', 50000);
    expect(end).toEqual({ year: 2026, soFarCents: 240000, monthsLeft: 2, totalCents: 340000 });
  });
});
