import { createDefaultData, normalizeData } from './default-data';

describe('normalizeData', () => {
  it('añade la lista de deudas a los datos guardados antes de existir', () => {
    const { receivables: _omitida, ...antiguos } = createDefaultData('2026-11-30');
    const data = normalizeData(antiguos, '2026-11-30');
    expect(data?.receivables).toEqual([]);
  });

  it('completa campos que falten en cada deuda', () => {
    const data = normalizeData(
      {
        ...createDefaultData('2026-11-30'),
        receivables: [
          { id: 'a', person: 'Ana', concept: 'Cena', amountCents: 100, date: '2026-11-01' },
        ],
      },
      '2026-11-30',
    );
    expect(data?.receivables[0]).toMatchObject({ dueDate: null, payments: [] });
  });

  it('añade la lista de compras a los datos guardados antes de existir', () => {
    const { purchases: _omitida, ...antiguos } = createDefaultData('2026-11-30');
    expect(normalizeData(antiguos, '2026-11-30')?.purchases).toEqual([]);
  });

  it('completa los cargos de meses cerrados antes de guardarlos', () => {
    const data = normalizeData(
      {
        ...createDefaultData('2026-11-30'),
        history: [
          {
            period: '2026-10',
            closedAt: '2026-11-01T00:00:00.000Z',
            salaryCents: 100,
            fixedCents: 0,
            savingsCents: 0,
            leisureBudgetCents: 100,
            leisureSpentCents: 0,
            leisure: [],
          },
        ],
      },
      '2026-11-30',
    );
    expect(data?.history[0].charges).toEqual([]);
  });

  it('da el color por defecto a los gastos fijos guardados sin color', () => {
    const data = normalizeData(
      {
        ...createDefaultData('2026-11-30'),
        fixedExpenses: [
          {
            id: 'a',
            name: 'Alquiler',
            amountCents: 100,
            chargeDay: 1,
            periodicity: 'monthly',
            anchorMonth: 1,
            active: true,
            reminderDays: null,
          },
        ],
      },
      '2026-11-30',
    );
    expect(data?.fixedExpenses[0].color).toBe('sand');
    expect(data?.fixedExpenses[0].repeat).toBeNull();
  });

  it('conserva las repeticiones personalizadas y pasa a mensual las que llegan rotas', () => {
    const e = {
      id: 'a',
      name: 'Pelu',
      amountCents: 1500,
      chargeDay: 2,
      anchorMonth: 12,
      active: true,
      reminderDays: null,
      color: 'pink',
    };
    const data = normalizeData(
      {
        ...createDefaultData('2026-11-30'),
        fixedExpenses: [
          {
            ...e,
            periodicity: 'custom',
            repeat: { every: 3, unit: 'week', start: '2026-12-02' },
          },
          { ...e, id: 'b', periodicity: 'custom', repeat: { every: 0, unit: 'week' } },
        ],
      },
      '2026-11-30',
    );
    expect(data?.fixedExpenses[0].repeat).toEqual({
      every: 3,
      unit: 'week',
      start: '2026-12-02',
      end: null,
    });
    expect(data?.fixedExpenses[1].periodicity).toBe('monthly');
    expect(data?.fixedExpenses[1].repeat).toBeNull();
  });

  it('los gastos del mes guardados sin categoría pasan a ser de ocio', () => {
    const base = createDefaultData('2026-11-30');
    const old = { id: 'a', concept: 'Cine', amountCents: 900, date: '2026-11-03' };
    const data = normalizeData(
      {
        ...base,
        currentMonth: { ...base.currentMonth, leisure: [old] },
        history: [
          {
            period: '2026-10',
            closedAt: '2026-11-01T00:00:00.000Z',
            salaryCents: 100,
            fixedCents: 0,
            savingsCents: 0,
            leisureBudgetCents: 100,
            leisureSpentCents: 900,
            leisure: [old],
            charges: [],
          },
        ],
      },
      '2026-11-30',
    );
    expect(data?.currentMonth.leisure[0].category).toBe('leisure');
    expect(data?.history[0].leisure[0].category).toBe('leisure');
  });
});
