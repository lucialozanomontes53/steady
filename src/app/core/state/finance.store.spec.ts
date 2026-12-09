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
    repeat: null,
    active: true,
    reminderDays: null,
    color: 'sand',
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
      repeat: null,
    });
    store.setSavings({ mode: 'percent', percent: 10 });
    store.addLeisure('Cine', 1500);

    expect(store.fixedCents()).toBe(80000); // el anual no cae en noviembre
    expect(store.savingsCents()).toBe(20000);
    expect(store.leisureBudgetCents()).toBe(100000);
    expect(store.leisureRemainingCents()).toBe(98500);
    expect(store.isOverBudget()).toBe(false);
  });

  it('lo que queda del mes baja con cada gasto y cada cargo pagado (el ahorro no resta)', () => {
    store.setSalary(200000);
    store.setSavings({ mode: 'percent', percent: 10 });
    const rent = store.addFixedExpense({
      ...base,
      name: 'Alquiler',
      amountCents: 80000,
      chargeDay: 1,
    });
    store.addIncome('Bizum', 5000, '2026-11-05');
    expect(store.remainingCents()).toBe(205000);

    store.addLeisure('Cine', 1500);
    expect(store.spentCents()).toBe(1500);
    expect(store.remainingCents()).toBe(203500);

    store.toggleChargePaid(rent.id, '2026-11-01');
    expect(store.spentCents()).toBe(81500);
    expect(store.remainingCents()).toBe(123500);
  });

  describe('dinero que me deben', () => {
    const debt = (over: Partial<Parameters<FinanceStore['addReceivable']>[0]> = {}) =>
      store.addReceivable({
        person: ' Ana ',
        concept: 'Cena',
        amountCents: 4000,
        date: '2026-11-20',
        dueDate: null,
        ...over,
      });

    it('suma lo pendiente sin tocar los cubos del mes', () => {
      store.setSalary(100000);
      debt();
      debt({ person: 'Luis', amountCents: 2500 });
      expect(store.receivablePendingCents()).toBe(6500);
      expect(store.debtorsCount()).toBe(2);
      expect(store.leisureRemainingCents()).toBe(90000);
      expect(store.receivablesPending()[0].person).toBe('Ana');
    });

    it('cobra en parcial y luego el resto', () => {
      const r = debt();
      store.collectReceivable(r.id, 1500);
      expect(store.receivablePendingCents()).toBe(2500);
      expect(store.receivablesPending()[0].paidCents).toBe(1500);

      store.collectReceivable(r.id, 99999); // nunca más de lo pendiente
      expect(store.receivablePendingCents()).toBe(0);
      expect(store.receivablesSettled()[0]).toMatchObject({
        settled: true,
        paidCents: 4000,
        settledOn: '2026-11-30',
      });
    });

    it('cobrar sin importe salda la deuda y se puede deshacer', () => {
      const r = debt();
      store.collectReceivable(r.id);
      expect(store.receivablesSettled().length).toBe(1);
      store.undoLastPayment(r.id);
      expect(store.receivablesPending()[0].pendingCents).toBe(4000);
    });

    it('ordena por fecha límite y detecta las vencidas', () => {
      debt({ person: 'Sin fecha', date: '2026-01-01' });
      debt({ person: 'Vencida', dueDate: '2026-11-25' });
      debt({ person: 'Pronto', dueDate: '2026-12-02' });
      expect(store.receivablesPending().map((r) => r.person)).toEqual([
        'Vencida',
        'Pronto',
        'Sin fecha',
      ]);
      expect(store.receivablesPending()[1].dueInDays).toBe(2);
      expect(store.overdueReceivables().map((r) => r.person)).toEqual(['Vencida']);
    });

    it('sugiere nombres ya usados sin repetir', () => {
      debt();
      debt({ person: 'ana' });
      debt({ person: 'Bea' });
      expect(store.knownDebtors()).toEqual(['ana', 'Bea']);
    });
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

  describe('cuenta de ahorros', () => {
    beforeEach(() => {
      store.setSalary(200000);
      store.addFixedExpense({ ...base, name: 'Alquiler', amountCents: 80000, chargeDay: 1 });
      store.setSavings({ mode: 'percent', percent: 10 }); // 200 € apartados
      store.addLeisure('Cena', 4000); // sobran 960 € del ocio
      today.set('2026-12-01');
    });

    it('al cerrar sin pasar nada, el saldo no cambia', () => {
      store.startNewMonth();
      expect(store.savingsBalanceCents()).toBe(0);
      expect(store.savingsMovements()).toEqual([]);
    });

    it('pasa lo apartado y lo que sobró (nunca más de lo que sobró)', () => {
      expect(store.leftoverCents()).toBe(96000);
      store.startNewMonth({ setAsideToSavings: true, leftoverToSavingsCents: 999999 });

      expect(store.savingsBalanceCents()).toBe(20000 + 96000);
      expect(store.savingsMovements().map((m) => [m.kind, m.amountCents, m.period])).toEqual(
        expect.arrayContaining([
          ['setAside', 20000, '2026-11'],
          ['leftover', 96000, '2026-11'],
        ]),
      );
      expect(store.savingsYearCents()).toBe(116000);
      expect(store.settings().setAsideToSavings).toBe(true);
    });

    it('pasa solo una parte del sobrante y recuerda no sumar lo apartado', () => {
      store.startNewMonth({ setAsideToSavings: false, leftoverToSavingsCents: 30000 });
      expect(store.savingsBalanceCents()).toBe(30000);
      expect(store.settings().setAsideToSavings).toBe(false);
    });

    it('meter y sacar a mano (nunca más de lo que hay)', () => {
      store.depositSavings(500000, 'Saldo inicial');
      store.withdrawSavings(700000, 'purchase', 'Viaje');
      expect(store.savingsBalanceCents()).toBe(0);
      expect(store.savingsYearCents()).toBe(0);
      expect(store.depositSavings(0, 'Nada')).toBeNull();
      expect(store.withdrawSavings(100, 'purchase', 'Nada')).toBeNull();
    });

    it('sacar a la cuenta lo suma como ingreso extra del mes y borrarlo lo deshace', () => {
      store.startNewMonth(); // diciembre abierto
      store.depositSavings(100000, 'Saldo inicial');
      const before = store.leisureRemainingCents();
      const m = store.withdrawSavings(30000, 'account', '', '2026-12-02')!;

      expect(store.savingsBalanceCents()).toBe(70000);
      expect(store.incomes()).toEqual([
        expect.objectContaining({ source: 'De ahorros', amountCents: 30000, date: '2026-12-02' }),
      ]);
      expect(store.leisureRemainingCents()).toBe(before + 30000);

      store.removeSavingsMovement(m.id);
      expect(store.incomes()).toEqual([]);
      expect(store.savingsBalanceCents()).toBe(100000);
    });

    it('sacar para una compra de la lista la marca como comprada sin tocar el ocio', () => {
      store.depositSavings(100000, 'Saldo inicial');
      const bike = store.addPurchase({
        name: 'Bici',
        priceCents: 40000,
        url: null,
        note: '',
        priority: 'normal',
      });
      const before = store.leisureRemainingCents();
      const m = store.withdrawSavings(40000, 'purchase', 'Bici', undefined, bike.id)!;

      expect(store.purchasesDone().map((p) => p.id)).toEqual([bike.id]);
      expect(store.leisureRemainingCents()).toBe(before);

      store.removeSavingsMovement(m.id);
      expect(store.purchasesPending().map((p) => p.id)).toEqual([bike.id]);
    });
  });

  describe('cargos pagados e historial', () => {
    it('marca y desmarca un cargo del mes y suma lo pagado', () => {
      const rent = store.addFixedExpense({
        ...base,
        name: 'Alquiler',
        amountCents: 80000,
        chargeDay: 1,
      });
      store.addFixedExpense({ ...base, name: 'Gimnasio', amountCents: 3000, chargeDay: 28 });

      store.toggleChargePaid(rent.id, '2026-11-01');
      expect(store.paidChargesCount()).toBe(1);
      expect(store.paidFixedCents()).toBe(80000);
      expect(store.unpaidFixedCents()).toBe(3000);
      expect(store.monthCharges().find((c) => c.expense.id === rent.id)?.paid).toBe(true);

      store.toggleChargePaid(rent.id, '2026-11-01');
      expect(store.paidChargesCount()).toBe(0);
    });

    it('no deja marcar cargos de otro mes', () => {
      const rent = store.addFixedExpense({
        ...base,
        name: 'Alquiler',
        amountCents: 80000,
        chargeDay: 1,
      });
      store.toggleChargePaid(rent.id, '2026-12-01');
      expect(store.data().currentMonth.paidCharges).toEqual([]);
    });

    it('un cargo pagado por adelantado deja de avisar y pasa al siguiente', () => {
      today.set('2026-11-20');
      const gym = store.addFixedExpense({
        ...base,
        name: 'Gimnasio',
        amountCents: 3000,
        chargeDay: 21,
      });
      expect(store.reminders()).toHaveLength(1);

      store.toggleChargePaid(gym.id, '2026-11-21');

      expect(store.reminders()).toHaveLength(0);
      expect(store.nextCharge()?.date).toBe('2026-12-21');
    });

    it('cada cargo del mes lleva su cuenta atrás y lo del mes siguiente va aparte', () => {
      today.set('2026-11-20');
      const rent = store.addFixedExpense({
        ...base,
        name: 'Alquiler',
        amountCents: 80000,
        chargeDay: 1,
      });
      store.addFixedExpense({ ...base, name: 'Gimnasio', amountCents: 3000, chargeDay: 21 });

      const [r, g] = store.monthCharges();
      expect(r).toMatchObject({ daysLeft: -19, remind: true });
      expect(g).toMatchObject({ daysLeft: 1, remind: true });

      store.toggleChargePaid(rent.id, '2026-11-01');
      expect(store.monthCharges()[0].remind).toBe(false);
      expect(store.upcomingAfterPeriod().map((c) => c.date)).toEqual(['2026-12-01']); // el gimnasio aún cae este mes
    });

    it('Nuevo mes guarda los cargos con su estado y empieza sin pagos', () => {
      const rent = store.addFixedExpense({
        ...base,
        name: 'Alquiler',
        amountCents: 80000,
        chargeDay: 1,
      });
      store.addFixedExpense({ ...base, name: 'Gimnasio', amountCents: 3000, chargeDay: 28 });
      store.toggleChargePaid(rent.id, '2026-11-01');
      today.set('2026-12-02');

      store.startNewMonth();
      store.removeFixedExpense(rent.id);

      expect(store.data().currentMonth.paidCharges).toEqual([]);
      expect(store.history()[0].charges).toEqual([
        {
          expenseId: rent.id,
          name: 'Alquiler',
          amountCents: 80000,
          date: '2026-11-01',
          paid: true,
        },
        expect.objectContaining({ name: 'Gimnasio', paid: false }),
      ]);
    });

    it('ordena el historial del más reciente al más antiguo', () => {
      today.set('2026-12-01');
      store.startNewMonth();
      today.set('2027-01-01');
      store.startNewMonth();
      expect(store.historyDesc().map((h) => h.period)).toEqual(['2026-12', '2026-11']);
    });
  });

  describe('día de cobro e ingresos', () => {
    it('con día de cobro 28 el mes va del 28 al 27 y se nombra por el mes en que se cobra', () => {
      store.setSalaryDay(28);
      // El mes abierto (noviembre) va del 28 nov al 27 dic.
      expect(store.periodBounds()).toEqual({ first: '2026-11-28', last: '2026-12-27' });
      today.set('2026-12-28');
      expect(store.todayPeriod()).toBe('2026-12');
      expect(store.isPeriodStale()).toBe(true);

      store.startNewMonth();
      expect(store.period()).toBe('2026-12');
      expect(store.periodBounds()).toEqual({ first: '2026-12-28', last: '2027-01-27' });
      expect(store.history()[0]).toMatchObject({ first: '2026-11-28', last: '2026-12-27' });
    });

    it('los cargos del mes son los que caen entre cobro y cobro', () => {
      store.setSalaryDay(28);
      store.addFixedExpense({ ...base, name: 'Alquiler', amountCents: 80000, chargeDay: 1 });
      store.addFixedExpense({ ...base, name: 'Gimnasio', amountCents: 3000, chargeDay: 28 });
      expect(store.monthCharges().map((c) => c.date)).toEqual(['2026-11-28', '2026-12-01']);
    });

    it('cerrar antes de tiempo (cobro adelantado) pasa al mes siguiente', () => {
      store.setSalaryDay(28);
      today.set('2026-12-25');
      expect(store.paydaySoon()).toBe(true);
      store.startNewMonth();
      expect(store.period()).toBe('2026-12');
      expect(store.salaryReceivedOn()).toBe('2026-12-25');
      expect(store.periodBounds().first).toBe('2026-12-25');
    });

    it('sin meses cerrados, elegir el día de cobro abre el mes en curso sin pedir cierre', () => {
      // Cuenta creada el 30 nov (mes natural); el 1 dic elige cobro el día 28.
      today.set('2026-12-01');
      expect(store.isPeriodStale()).toBe(true);
      store.setSalaryDay(28);
      expect(store.period()).toBe('2026-11');
      expect(store.periodBounds()).toEqual({ first: '2026-11-28', last: '2026-12-27' });
      expect(store.isPeriodStale()).toBe(false);
      expect(store.paydaySoon()).toBe(false);
    });

    it('si el mes abierto queda en el futuro, vuelve al mes en curso', () => {
      today.set('2026-12-01');
      store.startNewMonth(); // cierra noviembre, abre diciembre (mes natural)
      today.set('2026-12-10');
      store.setSalaryDay(5); // diciembre = 5 dic - 4 ene: ya en curso, se queda
      expect(store.period()).toBe('2026-12');
      store.setSalaryDay(20); // diciembre = 20 dic - 19 ene (futuro); noviembre ya cerrado
      expect(store.period()).toBe('2026-12');
    });

    it('con meses cerrados, cambiar el día de cobro no salta el mes abierto', () => {
      today.set('2026-12-01');
      store.startNewMonth(); // cierra noviembre, abre diciembre
      store.setSalaryDay(28);
      expect(store.period()).toBe('2026-12');
    });

    it('los ingresos extra suman a lo que queda para el ocio y van al historial', () => {
      store.setSalary(200000);
      store.setSavings({ mode: 'percent', percent: 10 });
      const extra = store.addIncome(' Vinted ', 5000, '2026-11-20');
      expect(store.extraIncomeCents()).toBe(5000);
      expect(store.incomeCents()).toBe(205000);
      expect(store.savingsCents()).toBe(20000); // el % se calcula sobre el sueldo
      expect(store.leisureBudgetCents()).toBe(185000);
      expect(store.knownIncomeSources()).toEqual(['Vinted']);

      store.setSalaryReceived('2026-11-27');
      today.set('2026-12-01');
      store.startNewMonth();
      expect(store.history()[0]).toMatchObject({
        salaryReceivedOn: '2026-11-27',
        extraIncomeCents: 5000,
        incomes: [extra],
      });
      expect(store.incomes()).toEqual([]);
      expect(store.salaryReceivedOn()).toBeNull();
    });
  });

  it('persiste los cambios en el repositorio', () => {
    store.setSalary(150000);
    TestBed.tick();
    expect(repo.saved?.salaryCents).toBe(150000);
  });

  describe('gastos puntuales', () => {
    it('se restan de lo disponible y se agrupan por categoría', () => {
      store.setSalary(100000);
      store.setSavings({ mode: 'amount', amountCents: 0 });
      store.addLeisure('Cena', 4000);
      store.addLeisure('Farmacia', 1250, '2026-11-02', 'health');
      store.addLeisure('Cine', 900, '2026-11-03', 'leisure');

      expect(store.leisureRemainingCents()).toBe(100000 - 6150);
      expect(store.spentByCategory()).toEqual([
        { category: 'leisure', cents: 4900 },
        { category: 'health', cents: 1250 },
      ]);
      expect(store.leisure().map((l) => l.concept)).toEqual(['Cena', 'Cine', 'Farmacia']);
    });

    it('el mes abierto marca las fechas permitidas', () => {
      expect(store.periodBounds()).toEqual({ first: '2026-11-01', last: '2026-11-30' });
    });
  });

  describe('Futuras compras', () => {
    const item = { url: null, note: '', priority: 'normal' } as const;

    it('ordena por prioridad y suma solo lo pendiente', () => {
      store.addPurchase({ ...item, name: 'Lámpara', priceCents: 3000 });
      store.addPurchase({ ...item, name: 'Abrigo', priceCents: 9000, priority: 'high' });
      store.addPurchase({ ...item, name: 'Libro', priceCents: 1500, priority: 'low' });

      expect(store.purchasesPending().map((p) => p.name)).toEqual(['Abrigo', 'Lámpara', 'Libro']);
      expect(store.purchasesPendingCents()).toBe(13500);

      store.markPurchased(store.purchasesPending()[0].id);
      expect(store.purchasesPendingCents()).toBe(4500);
      expect(store.purchasesDone()[0]).toMatchObject({ name: 'Abrigo', purchasedOn: '2026-11-30' });
    });

    it('al comprarla puede restarla del ocio y deshacerlo', () => {
      store.setSalary(100000);
      const p = store.addPurchase({ ...item, name: 'Auriculares', priceCents: 5000 });
      const before = store.leisureRemainingCents();

      store.markPurchased(p.id, true);
      expect(store.leisureRemainingCents()).toBe(before - 5000);
      expect(store.leisure()[0]).toMatchObject({ concept: 'Auriculares', category: 'shopping' });

      store.unmarkPurchased(p.id);
      expect(store.leisureRemainingCents()).toBe(before);
      expect(store.purchasesPending()).toHaveLength(1);
    });

    it('solo marcar no toca el ocio', () => {
      const p = store.addPurchase({ ...item, name: 'Taza', priceCents: 800 });
      store.markPurchased(p.id);
      expect(store.leisure()).toHaveLength(0);
    });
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
