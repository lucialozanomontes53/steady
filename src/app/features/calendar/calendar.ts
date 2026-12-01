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
} from '../../core/utils/date.utils';
import { MonthLabelPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { FadeOverflow } from '../../shared/ui/fade-overflow';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../shared/ui/labels';
import { UpcomingList } from '../../shared/ui/upcoming-list';

/** Lo que aparece en un día: un cargo fijo o un gasto puntual. */
interface DayEntry {
  id: string;
  name: string;
  amountCents: number;
  color: ExpenseColor;
  paid: boolean;
  /** Solo en los gastos puntuales. */
  category: SpendCategory | null;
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
  imports: [MoneyPipe, MonthLabelPipe, ShortDatePipe, UpcomingList, FadeOverflow],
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

  protected readonly monthTotal = computed(() =>
    this.charges().reduce((sum, c) => sum + c.expense.amountCents, 0),
  );

  /** Gastos puntuales del mes visible: los del mes abierto o los guardados en el historial. */
  protected readonly spends = computed<LeisureExpense[]>(() => {
    const key = this.viewKey();
    if (key === this.store.period()) return this.store.leisure();
    return this.store.history().find((h) => h.period === key)?.leisure ?? [];
  });

  protected readonly spendsTotal = computed(() =>
    this.spends().reduce((sum, l) => sum + l.amountCents, 0),
  );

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
    // Primero los cargos fijos y después los gastos puntuales del día.
    for (const c of this.charges()) {
      push(c.date, {
        id: chargeKey(c.expense.id, c.date),
        name: c.expense.name,
        amountCents: c.expense.amountCents,
        color: c.expense.color,
        paid: paid.has(chargeKey(c.expense.id, c.date)),
        category: null,
      });
    }
    for (const l of [...this.spends()].reverse()) {
      push(l.date, {
        id: l.id,
        name: l.concept,
        amountCents: l.amountCents,
        color: CATEGORY_COLORS[l.category],
        paid: false,
        category: l.category,
      });
    }
    return Array.from({ length: daysInMonth(year, month) }, (_, i) => {
      const date = makeIsoDate(year, month, i + 1);
      const entries = byDate.get(date) ?? [];
      return {
        date,
        day: i + 1,
        entries,
        totalCents: entries.reduce((s, e) => s + e.amountCents, 0),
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

  /** Claves de los cargos pagados (solo existen para el mes abierto en el Resumen). */
  private readonly paidKeys = computed(
    () =>
      new Set(
        this.store
          .monthCharges()
          .filter((c) => c.paid)
          .map((c) => c.key),
      ),
  );

  /** "Netflix (pagado), Cena" para lectores de pantalla. */
  protected names(d: DayCell): string {
    return d.entries.map((e) => e.name + (e.paid ? ' (pagado)' : '')).join(', ');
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
