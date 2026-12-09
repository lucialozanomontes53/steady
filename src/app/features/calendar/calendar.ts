import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import {
  ExpenseColor,
  IsoDate,
  LeisureExpense,
  SpendCategory,
} from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import {
  addMonths,
  chargeKey,
  chargesInMonth,
  daysInMonth,
  makeIsoDate,
  monthKey,
  parseIsoDate,
  paydayIn,
} from '../../core/utils/date.utils';
import { MonthLabelPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { FadeOverflow } from '../../shared/ui/fade-overflow';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../shared/ui/labels';

/** Lo que aparece en un día: un ingreso, un cargo fijo o un gasto puntual. */
interface DayEntry {
  id: string;
  name: string;
  amountCents: number;
  color: ExpenseColor;
  paid: boolean;
  /** Sueldo o ingreso extra (se pinta en verde con "+"). */
  income: boolean;
  /** Sueldo previsto que aún no se ha marcado como cobrado. */
  expected: boolean;
  /** Solo en los gastos puntuales. */
  category: SpendCategory | null;
  /** Día en que alguien te tiene que devolver dinero (Me deben). */
  debt: boolean;
}

interface DayCell {
  date: IsoDate;
  day: number;
  entries: DayEntry[];
  totalCents: number;
  isToday: boolean;
  isPast: boolean;
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/**
 * Cuadrícula mensual ligera con los cargos fijos y los gastos puntuales de cada día,
 * más la lista de próximos cargos. Sin librerías de calendario.
 */
@Component({
  selector: 'app-calendar',
  imports: [MoneyPipe, MonthLabelPipe, ShortDatePipe, FadeOverflow],
  templateUrl: './calendar.html',
  styleUrl: './calendar.css',
})
export class Calendar {
  protected readonly store = inject(FinanceStore);
  protected readonly weekdays = WEEKDAYS;

  /** Mes visible: arranca en el mes de hoy. */
  protected readonly view = signal(this.todayMonth());
  protected readonly viewKey = computed(() => monthKey(this.view().year, this.view().month));

  protected readonly charges = computed(() =>
    chargesInMonth(this.store.fixedExpenses(), this.view().year, this.view().month),
  );

  /**
   * Gastos puntuales del mes visible. Un mes de Steady va de cobro a cobro, así que se
   * buscan por fecha en el mes abierto y en todos los cerrados.
   */
  protected readonly spends = computed<LeisureExpense[]>(() => {
    const key = this.viewKey();
    return [...this.store.history().flatMap((h) => h.leisure), ...this.store.leisure()]
      .filter((l) => l.date.startsWith(key))
      .sort((a, b) => b.date.localeCompare(a.date));
  });

  /** Sueldos (cobrados o previstos) e ingresos extra del mes visible. */
  protected readonly incomes = computed<{ date: IsoDate; entry: DayEntry }[]>(() => {
    const key = this.viewKey();
    const { year, month } = this.view();
    const entries: { date: IsoDate; entry: DayEntry }[] = [];
    const income = (id: string, name: string, cents: number, date: IsoDate, expected = false) => {
      if (!date.startsWith(key)) return;
      entries.push({
        date,
        entry: {
          id,
          name,
          amountCents: cents,
          color: 'green',
          paid: false,
          income: true,
          expected,
          category: null,
          debt: false,
        },
      });
    };
    // El sueldo entra el primer día de cada mes de cobro (el día de cobro, o antes si
    // se cerró el mes antes de tiempo). Si aún no ha llegado, se ve como previsto.
    const today = this.store.today();
    for (const h of this.store.history()) {
      // Meses cerrados antes de existir el día de cobro: el día 1.
      const date = h.salaryReceivedOn ?? h.first ?? `${h.period}-01`;
      if (h.salaryCents > 0) income(`salary@${h.period}`, 'Sueldo', h.salaryCents, date);
      for (const i of h.incomes) income(i.id, i.source, i.amountCents, i.date);
    }
    const salaryDate = this.store.periodBounds().first;
    if (this.store.salaryCents() > 0) {
      income('salary@open', 'Sueldo', this.store.salaryCents(), salaryDate, salaryDate > today);
    }
    // Meses que aún no han llegado: el sueldo previsto en su día de cobro.
    if (this.store.salaryDay()) {
      const date = paydayIn(this.store.payday(), year, month);
      if (date > this.store.periodBounds().last && this.store.salaryCents() > 0) {
        income(`salary@${date}`, 'Sueldo', this.store.salaryCents(), date, true);
      }
    }
    for (const i of this.store.incomes()) {
      income(i.id, i.source, i.amountCents, i.date);
    }
    return entries;
  });

  /** Deudas pendientes cuya fecha límite cae en el mes visible. */
  protected readonly debtsDue = computed(() => {
    const key = this.viewKey();
    return this.store.receivablesPending().filter((r) => r.dueDate?.startsWith(key));
  });

  protected readonly categoryLabels = CATEGORY_LABELS;

  /** Huecos antes del día 1 (semana empieza en lunes). */
  protected readonly leadingBlanks = computed(() => {
    const { year, month } = this.view();
    return Array.from({ length: (new Date(year, month - 1, 1).getDay() + 6) % 7 });
  });

  protected readonly days = computed<DayCell[]>(() => {
    const { year, month } = this.view();
    const today = this.store.today();
    const paid = this.paidKeys();
    const byDate = new Map<IsoDate, DayEntry[]>();
    const push = (date: IsoDate, entry: DayEntry) =>
      byDate.set(date, [...(byDate.get(date) ?? []), entry]);
    // Primero los ingresos, luego los cargos fijos y después los gastos puntuales del día.
    for (const { date, entry } of this.incomes()) push(date, entry);
    for (const c of this.charges()) {
      push(c.date, {
        id: chargeKey(c.expense.id, c.date),
        name: c.expense.name,
        amountCents: c.expense.amountCents,
        color: c.expense.color,
        paid: paid.has(chargeKey(c.expense.id, c.date)),
        income: false,
        expected: false,
        category: null,
        debt: false,
      });
    }
    for (const l of [...this.spends()].reverse()) {
      push(l.date, {
        id: l.id,
        name: l.concept,
        amountCents: l.amountCents,
        color: CATEGORY_COLORS[l.category],
        paid: false,
        income: false,
        expected: false,
        category: l.category,
        debt: false,
      });
    }
    // Lo que te tienen que devolver: el día de la fecha límite, como ingreso previsto.
    for (const r of this.debtsDue()) {
      if (!r.dueDate) continue;
      push(r.dueDate, {
        id: `debt@${r.id}`,
        name: r.person,
        amountCents: r.pendingCents,
        color: 'green',
        paid: false,
        income: true,
        expected: true,
        category: null,
        debt: true,
      });
    }
    return Array.from({ length: daysInMonth(year, month) }, (_, i) => {
      const date = makeIsoDate(year, month, i + 1);
      const entries = byDate.get(date) ?? [];
      return {
        date,
        day: i + 1,
        entries,
        totalCents: entries.reduce((s, e) => s + (e.income ? 0 : e.amountCents), 0),
        isToday: date === today,
        isPast: date < today,
      };
    });
  });

  /** Día seleccionado; al cambiar de mes se reinicia al primer día con algo apuntado. */
  protected readonly selected = linkedSignal<IsoDate | null>(() => {
    const today = this.store.today();
    const days = this.days();
    return (
      days.find((d) => d.date === today)?.date ?? days.find((d) => d.entries.length)?.date ?? null
    );
  });

  protected readonly selectedCell = computed(
    () => this.days().find((d) => d.date === this.selected()) ?? null,
  );

  /** Claves de los cargos pagados: los del mes abierto y los de los meses cerrados. */
  private readonly paidKeys = computed(
    () =>
      new Set([
        ...this.store
          .monthCharges()
          .filter((c) => c.paid)
          .map((c) => c.key),
        ...this.store
          .history()
          .flatMap((h) =>
            h.charges.filter((c) => c.paid).map((c) => chargeKey(c.expenseId, c.date)),
          ),
      ]),
  );

  /** "Netflix (pagado), Cena" para lectores de pantalla. */
  protected names(d: DayCell): string {
    return d.entries
      .map(
        (e) =>
          (e.debt ? 'Te debe ' : e.income ? 'Ingreso ' : '') +
          e.name +
          (e.paid ? ' (pagado)' : e.expected && !e.debt ? ' (previsto)' : ''),
      )
      .join(', ');
  }

  protected move(delta: number): void {
    const { year, month } = this.view();
    this.view.set(addMonths(year, month, delta));
  }

  protected goToday(): void {
    this.view.set(this.todayMonth());
  }

  private todayMonth(): { year: number; month: number } {
    const { year, month } = parseIsoDate(this.store.today());
    return { year, month };
  }
}
