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
});
