import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { SteadyData } from '../models/finance.models';
import { FinanceRepository } from '../persistence/finance-repository';
import { ClockService } from '../services/clock.service';
import { FinanceStore } from './finance.store';

class MemoryRepository extends FinanceRepository {
  saved: SteadyData | null = null;
  override async load() {
    return null;
  }
  override async save(data: SteadyData) {
    this.saved = data;
  }
}

describe('FinanceStore', () => {
  let store: FinanceStore;
  let repo: MemoryRepository;
  const today = signal('2026-11-30');

  beforeEach(async () => {
    today.set('2026-11-30');
    repo = new MemoryRepository();
    TestBed.configureTestingModule({
      providers: [
        { provide: FinanceRepository, useValue: repo },
        { provide: ClockService, useValue: { today } },
      ],
    });
    store = TestBed.inject(FinanceStore);
    await store.init();
  });

  const base = {
    periodicity: 'monthly',
    anchorMonth: 1,
    active: true,
    reminderDays: null,
  } as const;

  it('calcula los tres cubos', () => {
    store.setSalary(200000);
    store.addFixedExpense({ ...base, name: 'Alquiler', amountCents: 80000, chargeDay: 1 });
    store.addFixedExpense({
      ...base,
      name: 'Seguro',
      amountCents: 30000,
      chargeDay: 10,
      periodicity: 'yearly',
      anchorMonth: 3,
    });
    store.setSavings({ mode: 'percent', percent: 10 });
    store.addLeisure('Cine', 1500);

    expect(store.fixedCents()).toBe(80000); // el anual no cae en noviembre
    expect(store.savingsCents()).toBe(20000);
    expect(store.leisureBudgetCents()).toBe(100000);
    expect(store.leisureRemainingCents()).toBe(98500);
    expect(store.isOverBudget()).toBe(false);
  });

  it('ahorro en € expone su equivalente en %', () => {
    store.setSalary(200000);
    store.setSavings({ mode: 'amount', amountCents: 50000 });
    expect(store.savingsPercent()).toBe(25);
  });

  it('avisa cuando fijos + ahorro superan el sueldo', () => {
    store.setSalary(100000);
    store.addFixedExpense({ ...base, name: 'Hipoteca', amountCents: 95000, chargeDay: 1 });
    expect(store.isOverBudget()).toBe(true);
    expect(store.alerts().some((a) => a.id === 'over-budget')).toBe(true);
  });

  it('ordena los próximos cargos y marca los recordatorios', () => {
    store.updateSettings({ defaultReminderDays: 3 });
    store.addFixedExpense({ ...base, name: 'Luz', amountCents: 6000, chargeDay: 2 });
    store.addFixedExpense({ ...base, name: 'Netflix', amountCents: 1299, chargeDay: 30 });
    store.addFixedExpense({
      ...base,
      name: 'Gym',
      amountCents: 3000,
      chargeDay: 15,
      reminderDays: 0,
    });

    const upcoming = store.upcomingCharges();
    expect(upcoming.map((c) => [c.expense.name, c.countdown])).toEqual([
      ['Netflix', 'Hoy'],
      ['Luz', 'En 2 días'],
      ['Gym', 'En 15 días'],
    ]);
    expect(store.reminders().map((r) => r.expense.name)).toEqual(['Netflix', 'Luz']);
  });

  it('la cuenta atrás avanza con el reloj', () => {
    store.addFixedExpense({ ...base, name: 'Luz', amountCents: 6000, chargeDay: 2 });
    expect(store.nextCharge()?.countdown).toBe('En 2 días');
    today.set('2026-12-01');
    expect(store.nextCharge()?.countdown).toBe('Mañana');
  });

  it('Nuevo mes guarda historial y reinicia solo el ocio', () => {
    store.setSalary(200000);
    store.addFixedExpense({ ...base, name: 'Alquiler', amountCents: 80000, chargeDay: 1 });
    store.addLeisure('Cena', 4000);
    today.set('2026-12-01');
    expect(store.isPeriodStale()).toBe(true);

    store.startNewMonth();

    expect(store.period()).toBe('2026-12');
    expect(store.leisure()).toEqual([]);
    expect(store.fixedExpenses()).toHaveLength(1);
    expect(store.salaryCents()).toBe(200000);
    expect(store.history()[0]).toMatchObject({ period: '2026-11', leisureSpentCents: 4000 });
  });

  it('persiste los cambios en el repositorio', () => {
    store.setSalary(150000);
    TestBed.tick();
    expect(repo.saved?.salaryCents).toBe(150000);
  });
});

describe('FinanceStore · carga por usuario', () => {
  class FlakyRepository extends FinanceRepository {
    saves = 0;
    fail = true;
    override async load(): Promise<SteadyData | null> {
      if (this.fail) throw new Error('offline');
      return null;
    }
    override async save() {
      this.saves++;
    }
  }

  it('si la carga falla no guarda nada y permite reintentar', async () => {
    const repo = new FlakyRepository();
    TestBed.configureTestingModule({
      providers: [
        { provide: FinanceRepository, useValue: repo },
        { provide: ClockService, useValue: { today: signal('2026-11-30') } },
      ],
    });
    const store = TestBed.inject(FinanceStore);
    await store.init();
    store.setSalary(1000);
    TestBed.tick();
    expect(store.loadError()).toBe(true);
    expect(repo.saves).toBe(0);

    repo.fail = false;
    await store.init();
    TestBed.tick();
    expect(store.loadError()).toBe(false);
    expect(repo.saves).toBe(1);
  });

  it('reset deja la app vacía al cerrar sesión', async () => {
    const repo = new FlakyRepository();
    repo.fail = false;
    TestBed.configureTestingModule({
      providers: [
        { provide: FinanceRepository, useValue: repo },
        { provide: ClockService, useValue: { today: signal('2026-11-30') } },
      ],
    });
    const store = TestBed.inject(FinanceStore);
    await store.init();
    store.setSalary(1000);
    await store.reset();
    expect(store.salaryCents()).toBe(0);
    expect(store.ready()).toBe(false);
  });
});
