import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  AppAlert,
  ExtraIncome,
  FixedExpense,
  LeisureExpense,
  MonthCharge,
  MonthSnapshot,
  PlannedPurchase,
  PurchasePriority,
  Receivable,
  ReceivableView,
  SavingsMovement,
  SavingsRule,
  SavingsUse,
  Settings,
  SpendCategory,
  SteadyData,
  UpcomingCharge,
} from '../models/finance.models';
import { createDefaultData, normalizeData } from '../persistence/default-data';
import { FinanceRepository } from '../persistence/finance-repository';
import { ClockService } from '../services/clock.service';
import {
  addDays,
  chargeKey,
  chargesInRange,
  countdownLabel,
  diffDays,
  nextChargeDate,
  nextPeriod,
  periodOf,
  periodRange,
} from '../utils/date.utils';
import { formatCents } from '../utils/money';
import {
  MonthStat,
  allMonthStats,
  monthStat,
  projectYearEnd,
  savingsRhythm,
} from '../utils/stats.utils';
import { newId } from '../utils/id';

export type NewFixedExpense = Omit<FixedExpense, 'id'>;
export type NewReceivable = Omit<Receivable, 'id' | 'payments'>;
export type NewPurchase = Pick<
  PlannedPurchase,
  'name' | 'priceCents' | 'url' | 'note' | 'priority'
>;

/** Qué hacer con el dinero al cerrar el mes (ver `startNewMonth`). */
export interface CloseMonthOptions {
  /** Parte del ocio que sobró que se pasa a ahorros (0 = se deja en la cuenta). */
  leftoverToSavingsCents?: number;
  /** Sumar también lo apartado del mes a la cuenta de ahorros. */
  setAsideToSavings?: boolean;
}

/** Origen del ingreso extra que se crea al sacar dinero de ahorros a la cuenta. */
export const SAVINGS_INCOME_SOURCE = 'De ahorros';

const PRIORITY_ORDER: Record<PurchasePriority, number> = { high: 0, normal: 1, low: 2 };

/**
 * Única fuente de verdad de la app.
 *
 * - Un solo `signal` con todo el estado persistible (`SteadyData`).
 * - Todo lo derivado (balances, cuenta atrás, alertas) son `computed`: nunca se guarda.
 * - Un `effect` persiste cada cambio a través de `FinanceRepository`.
 */
@Injectable({ providedIn: 'root' })
export class FinanceStore {
  private readonly repository = inject(FinanceRepository);
  private readonly clock = inject(ClockService);

  private readonly state = signal<SteadyData>(createDefaultData(this.clock.today()));
  private readonly hydrated = signal(false);
  private readonly loadFailed = signal(false);
  /** Evita que una carga lenta pise a otra más reciente (cambio rápido de cuenta). */
  private loadId = 0;

  constructor() {
    effect(() => {
      const data = this.state();
      if (this.hydrated()) void this.repository.save(data);
    });
  }

  /**
   * Carga los datos guardados. Se llama al arrancar (ver `app.config.ts`) y cada vez
   * que entra un usuario. Si la carga falla no se guarda nada, para no sobrescribir
   * los datos buenos con los de por defecto.
   */
  async init(): Promise<void> {
    const id = ++this.loadId;
    this.hydrated.set(false);
    this.loadFailed.set(false);
    try {
      const raw = await this.repository.load();
      if (id !== this.loadId) return;
      this.state.set(
        normalizeData(raw, this.clock.today()) ?? createDefaultData(this.clock.today()),
      );
      this.hydrated.set(true);
    } catch (error) {
      if (id !== this.loadId) return;
      console.error('Steady: no se han podido cargar los datos', error);
      this.loadFailed.set(true);
    }
  }

  /** Al cerrar sesión: sube lo pendiente y deja la app vacía. */
  async reset(): Promise<void> {
    await this.repository.flush();
    this.loadId++;
    this.hydrated.set(false);
    this.loadFailed.set(false);
    this.state.set(createDefaultData(this.clock.today()));
  }

  /** Escribe ya los cambios pendientes de guardar. */
  flush(): Promise<void> {
    return this.repository.flush();
  }

  readonly ready = this.hydrated.asReadonly();
  readonly loadError = this.loadFailed.asReadonly();

  // ---------------------------------------------------------------------------
  // Lectura directa del estado
  // ---------------------------------------------------------------------------

  readonly today = this.clock.today;
  readonly data = this.state.asReadonly();
  readonly salaryCents = computed(() => this.state().salaryCents);
  /** Día de cobro elegido (o `null`); `payday` es el que se usa para los cálculos. */
  readonly salaryDay = computed(() => this.state().salaryDay);
  readonly payday = computed(() => this.salaryDay() ?? 1);
  readonly salaryReceivedOn = computed(() => this.state().currentMonth.salaryReceivedOn);
  readonly fixedExpenses = computed(() => this.state().fixedExpenses);
  readonly savings = computed(() => this.state().savings);
  readonly settings = computed(() => this.state().settings);
  readonly period = computed(() => this.state().currentMonth.period);
  readonly leisure = computed(() =>
    [...this.state().currentMonth.leisure].sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly history = computed(() => this.state().history);

  /**
   * Primer y último día del mes abierto: de día de cobro a día de cobro (los gastos e
   * ingresos se apuntan dentro). Si el sueldo llegó unos días antes (p. ej. porque el día
   * de cobro caía en fin de semana), el periodo empieza ese día.
   */
  readonly periodBounds = computed(() => {
    const range = periodRange(this.period(), this.payday());
    const received = this.salaryReceivedOn();
    const early = received && received < range.first && diffDays(received, range.first) <= 10;
    return early ? { ...range, first: received } : range;
  });

  /** Periodo al que pertenece hoy según el día de cobro. */
  readonly todayPeriod = computed(() => periodOf(this.today(), this.payday()));

  /** Ingresos extra del mes, el más reciente primero. */
  readonly incomes = computed(() =>
    [...this.state().currentMonth.incomes].sort((a, b) => b.date.localeCompare(a.date)),
  );

  readonly extraIncomeCents = computed(() =>
    this.state().currentMonth.incomes.reduce((sum, i) => sum + i.amountCents, 0),
  );

  /** Todo lo que entra este mes: sueldo más ingresos extra. */
  readonly incomeCents = computed(() => this.salaryCents() + this.extraIncomeCents());

  /** Orígenes ya usados, para sugerirlos al apuntar otro ingreso. */
  readonly knownIncomeSources = computed(() => {
    const byKey = new Map<string, string>();
    const all = [
      ...this.state().history.flatMap((h) => h.incomes),
      ...this.state().currentMonth.incomes,
    ];
    // «De ahorros» lo pone la app al sacar dinero de ahorros: no se sugiere.
    for (const i of all) {
      if (i.source !== SAVINGS_INCOME_SOURCE) byKey.set(i.source.toLocaleLowerCase('es'), i.source);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'es'));
  });

  /** Lo gastado este mes por categoría, de más a menos (solo las que tienen algo). */
  readonly spentByCategory = computed(() => {
    const totals = new Map<SpendCategory, number>();
    for (const l of this.state().currentMonth.leisure) {
      totals.set(l.category, (totals.get(l.category) ?? 0) + l.amountCents);
    }
    return [...totals]
      .map(([category, cents]) => ({ category, cents }))
      .sort((a, b) => b.cents - a.cents);
  });

  /** Meses cerrados, el más reciente primero. */
  readonly historyDesc = computed(() =>
    [...this.history()].sort((a, b) => b.period.localeCompare(a.period)),
  );

  // ---------------------------------------------------------------------------
  // Balances del mes en curso
  // ---------------------------------------------------------------------------

  /** Cargos fijos que caen en el mes en curso (respetando trimestrales y anuales). */
  readonly chargesThisPeriod = computed(() => {
    const { first, last } = this.periodBounds();
    return chargesInRange(this.fixedExpenses(), first, last);
  });

  readonly fixedCents = computed(() =>
    this.chargesThisPeriod().reduce((sum, c) => sum + c.expense.amountCents, 0),
  );

  // ---------------------------------------------------------------------------
  // Cargos pagados del mes abierto
  // ---------------------------------------------------------------------------

  private readonly paidKeys = computed(() => new Set(this.state().currentMonth.paidCharges));

  /** Cargos del mes abierto con su estado de pago, por fecha. */
  readonly monthCharges = computed<MonthCharge[]>(() => {
    const paid = this.paidKeys();
    const today = this.today();
    const defaultReminder = this.settings().defaultReminderDays;
    return this.chargesThisPeriod().map((c) => {
      const key = chargeKey(c.expense.id, c.date);
      const isPaid = paid.has(key);
      const daysLeft = diffDays(today, c.date);
      const remind = !isPaid && daysLeft <= (c.expense.reminderDays ?? defaultReminder);
      return { ...c, key, paid: isPaid, daysLeft, remind };
    });
  });

  readonly paidChargesCount = computed(() => this.monthCharges().filter((c) => c.paid).length);

  readonly paidFixedCents = computed(() =>
    this.monthCharges().reduce((sum, c) => sum + (c.paid ? c.expense.amountCents : 0), 0),
  );

  /** Lo que queda por pagar de los gastos fijos del mes. */
  readonly unpaidFixedCents = computed(() => this.fixedCents() - this.paidFixedCents());

  readonly savingsCents = computed(() => {
    const rule = this.savings();
    return rule.mode === 'percent'
      ? Math.round((this.salaryCents() * rule.percent) / 100)
      : rule.amountCents;
  });

  /** Ahorro expresado en % del sueldo (útil para mostrar la equivalencia). */
  readonly savingsPercent = computed(() => {
    const salary = this.salaryCents();
    return salary > 0 ? (this.savingsCents() / salary) * 100 : 0;
  });

  /** Lo que queda para gastar tras fijos y ahorro (los ingresos extra suman aquí). */
  readonly leisureBudgetCents = computed(
    () => this.incomeCents() - this.fixedCents() - this.savingsCents(),
  );

  readonly leisureSpentCents = computed(() =>
    this.state().currentMonth.leisure.reduce((sum, l) => sum + l.amountCents, 0),
  );

  readonly leisureRemainingCents = computed(
    () => this.leisureBudgetCents() - this.leisureSpentCents(),
  );

  readonly isOverBudget = computed(() => this.leisureBudgetCents() < 0);

  /** Lo que ya ha salido este mes: cargos fijos marcados como pagados y gastos del mes. */
  readonly spentCents = computed(() => this.paidFixedCents() + this.leisureSpentCents());

  /**
   * Número grande del Resumen: lo que queda del mes (ingresos − lo que ya ha salido). Baja al
   * apuntar un gasto o marcar un cargo como pagado. El ahorro no resta: sigue en la cuenta
   * hasta cerrar el mes.
   */
  readonly remainingCents = computed(() => this.incomeCents() - this.spentCents());

  /** Hoy ya cae después del mes abierto (ha llegado el día de cobro): toca "Nuevo mes". */
  readonly isPeriodStale = computed(() => this.today() > this.periodBounds().last);

  /** Faltan 3 días o menos para el día de cobro: puede que el sueldo llegue antes. */
  readonly paydaySoon = computed(() => {
    if (!this.salaryDay() || this.isPeriodStale()) return false;
    return diffDays(this.today(), this.periodBounds().last) < 3;
  });

  // ---------------------------------------------------------------------------
  // Estadísticas y previsión de ahorro (ver `stats.utils.ts`)
  // ---------------------------------------------------------------------------

  /** El mes abierto en el mismo formato que los cerrados (números provisionales). */
  readonly currentMonthStat = computed<MonthStat>(() =>
    monthStat(
      {
        period: this.period(),
        salaryCents: this.salaryCents(),
        extraCents: this.extraIncomeCents(),
        fixedCents: this.fixedCents(),
        setAsideCents: this.savingsCents(),
        leisure: this.state().currentMonth.leisure,
      },
      true,
    ),
  );

  /** Todos los meses con datos, del más antiguo al abierto. */
  readonly monthStats = computed(() => allMonthStats(this.history(), this.currentMonthStat()));

  /** Ahorro medio al mes (últimos meses cerrados, o el plan si aún no hay). */
  readonly savingsRhythm = computed(() => savingsRhythm(this.monthStats(), this.savingsCents()));

  readonly yearEnd = computed(() =>
    projectYearEnd(this.monthStats(), this.period(), this.savingsRhythm().monthlyCents),
  );

  // ---------------------------------------------------------------------------
  // Próximos cargos y recordatorios
  // ---------------------------------------------------------------------------

  readonly upcomingCharges = computed<UpcomingCharge[]>(() => {
    const today = this.today();
    const defaultReminder = this.settings().defaultReminderDays;
    const paid = this.paidKeys();
    return this.fixedExpenses()
      .filter((e) => e.active)
      .flatMap((expense) => {
        let date = nextChargeDate(expense, today);
        // Si ya está marcado como pagado, el próximo es el siguiente cargo.
        if (date && paid.has(chargeKey(expense.id, date))) {
          date = nextChargeDate(expense, addDays(date, 1));
        }
        if (!date) return [];
        const daysLeft = diffDays(today, date);
        const reminderDays = expense.reminderDays ?? defaultReminder;
        return [
          {
            expense,
            date,
            daysLeft,
            countdown: countdownLabel(daysLeft),
            reminderDays,
            remind: daysLeft <= reminderDays,
          },
        ];
      })
      .sort((a, b) => a.daysLeft - b.daysLeft || a.expense.name.localeCompare(b.expense.name));
  });

  readonly nextCharge = computed(() => this.upcomingCharges()[0] ?? null);

  /** Próximos cargos que ya caen después del mes abierto. */
  readonly upcomingAfterPeriod = computed(() => {
    const last = this.periodBounds().last;
    return this.upcomingCharges().filter((c) => c.date > last);
  });

  readonly reminders = computed(() => this.upcomingCharges().filter((c) => c.remind));

  readonly alerts = computed<AppAlert[]>(() => {
    const alerts: AppAlert[] = [];
    if (this.isOverBudget()) {
      alerts.push({
        id: 'over-budget',
        level: 'warning',
        message: `Gastos fijos y ahorro superan lo que entra este mes en ${formatCents(-this.leisureBudgetCents())}.`,
      });
    } else if (this.leisureRemainingCents() < 0) {
      alerts.push({
        id: 'leisure-over',
        level: 'warning',
        message: `Te has pasado ${formatCents(-this.leisureRemainingCents())} del ocio de este mes.`,
      });
    }
    for (const r of this.reminders()) {
      alerts.push({
        id: `reminder-${r.expense.id}-${r.date}`,
        level: 'info',
        message: `${r.expense.name}: ${formatCents(r.expense.amountCents)} ${r.countdown.toLowerCase()}.`,
      });
    }
    return alerts;
  });

  // ---------------------------------------------------------------------------
  // Cuenta de ahorros
  // ---------------------------------------------------------------------------

  /** Movimientos de la cuenta de ahorros, el más reciente primero. */
  readonly savingsMovements = computed(() =>
    [...this.state().savingsMovements].sort(
      (a, b) => b.date.localeCompare(a.date) || (b.period ?? '').localeCompare(a.period ?? ''),
    ),
  );

  /** Lo que hay ahorrado: la suma de todos los movimientos. */
  readonly savingsBalanceCents = computed(() =>
    this.state().savingsMovements.reduce((sum, m) => sum + m.amountCents, 0),
  );

  /** Lo pasado a ahorros al cerrar meses en el año natural de hoy (sin movimientos a mano). */
  readonly savingsYearCents = computed(() => {
    const year = this.today().slice(0, 4);
    return this.state()
      .savingsMovements.filter((m) => m.date.startsWith(year) && m.kind !== 'manual')
      .reduce((sum, m) => sum + m.amountCents, 0);
  });

  /** Lo que sobra del ocio del mes abierto (lo que se puede pasar a ahorros al cerrarlo). */
  readonly leftoverCents = computed(() => Math.max(0, this.leisureRemainingCents()));

  // ---------------------------------------------------------------------------
  // Dinero que me deben
  // ---------------------------------------------------------------------------

  private readonly receivableViews = computed<ReceivableView[]>(() => {
    const today = this.today();
    return this.state().receivables.map((r) => {
      const paidCents = r.payments.reduce((sum, p) => sum + p.amountCents, 0);
      const pendingCents = Math.max(0, r.amountCents - paidCents);
      const lastPayment = r.payments.reduce<string | null>(
        (last, p) => (last && last > p.date ? last : p.date),
        null,
      );
      return {
        ...r,
        paidCents,
        pendingCents,
        settled: pendingCents === 0,
        settledOn: pendingCents === 0 ? lastPayment : null,
        dueInDays: r.dueDate ? diffDays(today, r.dueDate) : null,
      };
    });
  });

  /** Pendientes: primero las que tienen fecha límite (la más cercana antes), luego por antigüedad. */
  readonly receivablesPending = computed(() =>
    this.receivableViews()
      .filter((r) => !r.settled)
      .sort(
        (a, b) =>
          (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
          a.date.localeCompare(b.date) ||
          a.person.localeCompare(b.person),
      ),
  );

  /** Ya cobradas, la más reciente primero. */
  readonly receivablesSettled = computed(() =>
    this.receivableViews()
      .filter((r) => r.settled)
      .sort((a, b) => (b.settledOn ?? b.date).localeCompare(a.settledOn ?? a.date)),
  );

  readonly receivablePendingCents = computed(() =>
    this.receivablesPending().reduce((sum, r) => sum + r.pendingCents, 0),
  );

  /** Personas distintas con algo pendiente. */
  readonly debtorsCount = computed(
    () => new Set(this.receivablesPending().map((r) => r.person.toLocaleLowerCase('es'))).size,
  );

  readonly overdueReceivables = computed(() =>
    this.receivablesPending().filter((r) => r.dueInDays !== null && r.dueInDays < 0),
  );

  /** Nombres ya usados, para sugerirlos al apuntar otra deuda. */
  readonly knownDebtors = computed(() => {
    const byKey = new Map<string, string>();
    for (const r of this.state().receivables) byKey.set(r.person.toLocaleLowerCase('es'), r.person);
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'es'));
  });

  // ---------------------------------------------------------------------------
  // Futuras compras
  // ---------------------------------------------------------------------------

  /** Pendientes: primero por prioridad, luego la más antigua. */
  readonly purchasesPending = computed(() =>
    this.state()
      .purchases.filter((p) => !p.purchasedOn)
      .sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          a.addedOn.localeCompare(b.addedOn) ||
          a.name.localeCompare(b.name, 'es'),
      ),
  );

  /** Ya compradas, la más reciente primero. */
  readonly purchasesDone = computed(() =>
    this.state()
      .purchases.filter((p) => p.purchasedOn)
      .sort((a, b) => (b.purchasedOn ?? '').localeCompare(a.purchasedOn ?? '')),
  );

  readonly purchasesPendingCents = computed(() =>
    this.purchasesPending().reduce((sum, p) => sum + p.priceCents, 0),
  );

  // ---------------------------------------------------------------------------
  // Acciones
  // ---------------------------------------------------------------------------

  setSalary(cents: number): void {
    this.patch({ salaryCents: Math.max(0, Math.round(cents)) });
  }

  /** Día de cobro (1-31) o `null` para usar el mes natural. */
  setSalaryDay(day: number | null): void {
    const valid = day !== null && Number.isInteger(day) && day >= 1 && day <= 31;
    const salaryDay = valid ? day : null;
    this.state.update((s) => {
      // El mes abierto pasa a ser el que está en curso según el nuevo día de cobro si no
      // hay meses cerrados (quien empieza a usar la app tras cobrar no debe cerrar un mes
      // que nunca apuntó) o si había quedado en el futuro. Nunca se pisa un mes cerrado.
      const current = periodOf(this.today(), salaryDay ?? 1);
      const lastClosed = s.history.reduce((max, h) => (h.period > max ? h.period : max), '');
      const adopt = current > lastClosed && (!s.history.length || s.currentMonth.period > current);
      const period = adopt ? current : s.currentMonth.period;
      return { ...s, salaryDay, currentMonth: { ...s.currentMonth, period } };
    });
  }

  /** Marca el día en que ha llegado el sueldo de este mes (`null` lo desmarca). */
  setSalaryReceived(date: string | null): void {
    this.state.update((s) => ({
      ...s,
      currentMonth: { ...s.currentMonth, salaryReceivedOn: date },
    }));
  }

  /** Apunta un ingreso extra del mes abierto. */
  addIncome(source: string, amountCents: number, date = this.today()): ExtraIncome {
    const item: ExtraIncome = { id: newId(), source: source.trim(), amountCents, date };
    this.state.update((s) => ({
      ...s,
      currentMonth: { ...s.currentMonth, incomes: [...s.currentMonth.incomes, item] },
    }));
    return item;
  }

  removeIncome(id: string): void {
    this.state.update((s) => ({
      ...s,
      currentMonth: {
        ...s.currentMonth,
        incomes: s.currentMonth.incomes.filter((i) => i.id !== id),
      },
    }));
  }

  setSavings(rule: Partial<SavingsRule>): void {
    this.patch({ savings: { ...this.savings(), ...rule } });
  }

  updateSettings(settings: Partial<Settings>): void {
    this.patch({ settings: { ...this.settings(), ...settings } });
  }

  addFixedExpense(expense: NewFixedExpense): FixedExpense {
    const created: FixedExpense = { ...expense, id: newId() };
    this.patch({ fixedExpenses: [...this.fixedExpenses(), created] });
    return created;
  }

  updateFixedExpense(id: string, changes: Partial<NewFixedExpense>): void {
    this.patch({
      fixedExpenses: this.fixedExpenses().map((e) => (e.id === id ? { ...e, ...changes } : e)),
    });
  }

  toggleFixedExpense(id: string): void {
    const expense = this.fixedExpenses().find((e) => e.id === id);
    if (expense) this.updateFixedExpense(id, { active: !expense.active });
  }

  removeFixedExpense(id: string): void {
    this.patch({ fixedExpenses: this.fixedExpenses().filter((e) => e.id !== id) });
  }

  /** Apunta un gasto puntual (no fijo) del mes abierto. */
  addLeisure(
    concept: string,
    amountCents: number,
    date = this.today(),
    category: SpendCategory = 'leisure',
  ): LeisureExpense {
    const item: LeisureExpense = {
      id: newId(),
      concept: concept.trim(),
      amountCents,
      date,
      category,
    };
    this.state.update((s) => ({
      ...s,
      currentMonth: { ...s.currentMonth, leisure: [...s.currentMonth.leisure, item] },
    }));
    return item;
  }

  removeLeisure(id: string): void {
    this.state.update((s) => ({
      ...s,
      currentMonth: {
        ...s.currentMonth,
        leisure: s.currentMonth.leisure.filter((l) => l.id !== id),
      },
    }));
  }

  addReceivable(receivable: NewReceivable): Receivable {
    const created: Receivable = {
      ...receivable,
      person: receivable.person.trim(),
      concept: receivable.concept.trim(),
      id: newId(),
      payments: [],
    };
    this.patchReceivables((list) => [...list, created]);
    return created;
  }

  updateReceivable(id: string, changes: Partial<NewReceivable>): void {
    this.patchReceivables((list) => list.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }

  removeReceivable(id: string): void {
    this.patchReceivables((list) => list.filter((r) => r.id !== id));
  }

  /**
   * Apunta un cobro. Sin importe se cobra todo lo pendiente; con importe, un cobro
   * parcial (nunca más de lo que queda).
   */
  collectReceivable(id: string, amountCents?: number, date = this.today()): void {
    const view = this.receivableViews().find((r) => r.id === id);
    if (!view || view.settled) return;
    const cents = Math.min(view.pendingCents, Math.round(amountCents ?? view.pendingCents));
    if (cents <= 0) return;
    this.patchReceivables((list) =>
      list.map((r) =>
        r.id === id
          ? { ...r, payments: [...r.payments, { id: newId(), amountCents: cents, date }] }
          : r,
      ),
    );
  }

  /** Deshace el último cobro apuntado (por si se marcó por error). */
  undoLastPayment(id: string): void {
    this.patchReceivables((list) =>
      list.map((r) => (r.id === id ? { ...r, payments: r.payments.slice(0, -1) } : r)),
    );
  }

  addPurchase(purchase: NewPurchase): PlannedPurchase {
    const created: PlannedPurchase = {
      ...purchase,
      name: purchase.name.trim(),
      note: purchase.note.trim(),
      id: newId(),
      addedOn: this.today(),
      purchasedOn: null,
      leisureId: null,
    };
    this.patchPurchases((list) => [...list, created]);
    return created;
  }

  updatePurchase(id: string, changes: Partial<NewPurchase>): void {
    this.patchPurchases((list) => list.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  }

  removePurchase(id: string): void {
    this.patchPurchases((list) => list.filter((p) => p.id !== id));
  }

  /**
   * Marca una compra como hecha. Con `addToLeisure` además la apunta como gasto puntual
   * del mes (categoría Compras) (con el precio de la lista), y guarda el vínculo para poder deshacerlo.
   */
  markPurchased(id: string, addToLeisure = false): void {
    const purchase = this.state().purchases.find((p) => p.id === id);
    if (!purchase || purchase.purchasedOn) return;
    const leisure =
      addToLeisure && purchase.priceCents > 0
        ? this.addLeisure(purchase.name, purchase.priceCents, this.today(), 'shopping')
        : null;
    this.updatePurchaseRaw(id, { purchasedOn: this.today(), leisureId: leisure?.id ?? null });
  }

  /** Vuelve a dejarla pendiente y quita el gasto de ocio que se creó al comprarla (si sigue ahí). */
  unmarkPurchased(id: string): void {
    const purchase = this.state().purchases.find((p) => p.id === id);
    if (!purchase?.purchasedOn) return;
    if (purchase.leisureId) this.removeLeisure(purchase.leisureId);
    this.updatePurchaseRaw(id, { purchasedOn: null, leisureId: null });
  }

  /**
   * Marca (o desmarca) como pagado un cargo del mes abierto. Solo vale para cargos que
   * caen en ese mes: los de otros meses se marcan cuando toque.
   */
  toggleChargePaid(expenseId: string, date: string): void {
    const { first, last } = this.periodBounds();
    if (date < first || date > last) return;
    const key = chargeKey(expenseId, date);
    this.state.update((s) => {
      const list = s.currentMonth.paidCharges;
      const paidCharges = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
      return { ...s, currentMonth: { ...s.currentMonth, paidCharges } };
    });
  }

  /**
   * Cierra el mes abierto: guarda una foto en el historial y empieza el mes actual
   * con el ocio a cero. Plantilla de gastos fijos, sueldo y ahorro se mantienen.
   *
   * Con `options` se pasa dinero a la cuenta de ahorros: lo apartado del mes y/o lo que
   * sobró del ocio (nunca más de lo que sobró). Sin pasarlo, el dinero se queda en la
   * cuenta y no cambia nada.
   */
  startNewMonth(options: CloseMonthOptions = {}): void {
    const snapshot: MonthSnapshot = {
      period: this.period(),
      closedAt: new Date().toISOString(),
      salaryCents: this.salaryCents(),
      fixedCents: this.fixedCents(),
      savingsCents: this.savingsCents(),
      leisureBudgetCents: this.leisureBudgetCents(),
      leisureSpentCents: this.leisureSpentCents(),
      leisure: this.state().currentMonth.leisure,
      first: this.periodBounds().first,
      last: this.periodBounds().last,
      salaryReceivedOn: this.salaryReceivedOn(),
      incomes: this.state().currentMonth.incomes,
      extraIncomeCents: this.extraIncomeCents(),
      charges: this.monthCharges().map((c) => ({
        expenseId: c.expense.id,
        name: c.expense.name,
        amountCents: c.expense.amountCents,
        date: c.date,
        paid: c.paid,
      })),
    };
    // Lo normal es cerrar al cobrar: el nuevo mes es el de hoy. Si se cierra antes de
    // tiempo (el sueldo llegó antes), se pasa al siguiente.
    const today = this.today();
    const todayPeriod = this.todayPeriod();
    const early = todayPeriod <= snapshot.period;
    const period = early ? nextPeriod(snapshot.period) : todayPeriod;

    const movements: SavingsMovement[] = [];
    const move = (kind: SavingsMovement['kind'], amountCents: number) =>
      movements.push({
        id: newId(),
        kind,
        amountCents,
        date: today,
        note: '',
        period: snapshot.period,
        use: null,
        incomeId: null,
        purchaseId: null,
      });
    const setAside = options.setAsideToSavings ?? false;
    if (setAside && snapshot.savingsCents > 0) move('setAside', snapshot.savingsCents);
    const leftover = Math.min(
      this.leftoverCents(),
      Math.max(0, Math.round(options.leftoverToSavingsCents ?? 0)),
    );
    if (leftover > 0) move('leftover', leftover);

    this.state.update((s) => ({
      ...s,
      settings:
        options.setAsideToSavings === undefined
          ? s.settings
          : { ...s.settings, setAsideToSavings: setAside },
      // Si se vuelve a cerrar el mismo mes, sus movimientos automáticos se rehacen.
      savingsMovements: [
        ...s.savingsMovements.filter((m) => m.kind === 'manual' || m.period !== snapshot.period),
        ...movements,
      ],
      history: [...s.history.filter((h) => h.period !== snapshot.period), snapshot],
      currentMonth: {
        period,
        // Si se cierra antes de tiempo es porque el sueldo ya ha llegado.
        salaryReceivedOn: early ? today : null,
        incomes: [],
        leisure: [],
        paidCharges: [],
      },
    }));
  }

  /** Mete dinero a mano en la cuenta de ahorros (saldo inicial, un extra...). */
  depositSavings(amountCents: number, note: string, date = this.today()): SavingsMovement | null {
    const cents = Math.round(amountCents);
    if (cents <= 0) return null;
    return this.pushMovement({ amountCents: cents, note, date });
  }

  /**
   * Saca dinero de ahorros (nunca más de lo que hay) y dice para qué:
   * - `account`: vuelve a la cuenta normal y entra como ingreso extra del mes abierto
   *   (con fecha dentro del mes), así suma a lo que queda para el ocio.
   * - `purchase`: se gasta en algo; no toca el mes. Si es una compra de la lista
   *   (`purchaseId`), se marca como comprada.
   */
  withdrawSavings(
    amountCents: number,
    use: SavingsUse,
    note: string,
    date = this.today(),
    purchaseId: string | null = null,
  ): SavingsMovement | null {
    const cents = Math.min(Math.round(amountCents), this.savingsBalanceCents());
    if (cents <= 0) return null;
    let incomeId: string | null = null;
    if (use === 'account') {
      const { first, last } = this.periodBounds();
      const inMonth = date < first ? first : date > last ? last : date;
      incomeId = this.addIncome(SAVINGS_INCOME_SOURCE, cents, inMonth).id;
    }
    const purchase =
      use === 'purchase' && purchaseId
        ? this.state().purchases.find((p) => p.id === purchaseId && !p.purchasedOn)
        : undefined;
    if (purchase) this.markPurchased(purchase.id, false);
    return this.pushMovement({
      amountCents: -cents,
      note,
      date,
      use,
      incomeId,
      purchaseId: purchase?.id ?? null,
    });
  }

  /** Borra un movimiento y deshace lo que creó (el ingreso del mes o la compra marcada). */
  removeSavingsMovement(id: string): void {
    const movement = this.state().savingsMovements.find((m) => m.id === id);
    if (!movement) return;
    if (movement.incomeId) this.removeIncome(movement.incomeId);
    if (movement.purchaseId) {
      const purchase = this.state().purchases.find((p) => p.id === movement.purchaseId);
      if (purchase?.purchasedOn && !purchase.leisureId) this.unmarkPurchased(purchase.id);
    }
    this.patch({ savingsMovements: this.state().savingsMovements.filter((m) => m.id !== id) });
  }

  private pushMovement(
    m: Pick<SavingsMovement, 'amountCents' | 'note' | 'date'> & Partial<SavingsMovement>,
  ): SavingsMovement {
    const item: SavingsMovement = {
      id: newId(),
      kind: 'manual',
      period: null,
      use: null,
      incomeId: null,
      purchaseId: null,
      ...m,
      note: m.note.trim(),
    };
    this.patch({ savingsMovements: [...this.state().savingsMovements, item] });
    return item;
  }

  private updatePurchaseRaw(id: string, changes: Partial<PlannedPurchase>): void {
    this.patchPurchases((list) => list.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  }

  private patchPurchases(fn: (list: PlannedPurchase[]) => PlannedPurchase[]): void {
    this.state.update((s) => ({ ...s, purchases: fn(s.purchases) }));
  }

  private patchReceivables(fn: (list: Receivable[]) => Receivable[]): void {
    this.state.update((s) => ({ ...s, receivables: fn(s.receivables) }));
  }

  private patch(changes: Partial<SteadyData>): void {
    this.state.update((s) => ({ ...s, ...changes }));
  }
}
