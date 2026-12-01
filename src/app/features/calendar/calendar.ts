import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Charge, IsoDate } from '../../core/models/finance.models';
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
import { UpcomingList } from '../../shared/ui/upcoming-list';

interface DayCell {
  date: IsoDate;
  day: number;
  charges: Charge[];
  totalCents: number;
  isToday: boolean;
  isPast: boolean;
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Cuadrícula mensual ligera + lista de próximos cargos. Sin librerías de calendario. */
@Component({
  selector: 'app-calendar',
  imports: [MoneyPipe, MonthLabelPipe, ShortDatePipe, UpcomingList],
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

  /** Huecos antes del día 1 (semana empieza en lunes). */
  protected readonly leadingBlanks = computed(() => {
    const { year, month } = this.view();
    return Array.from({ length: (new Date(year, month - 1, 1).getDay() + 6) % 7 });
  });

  protected readonly days = computed<DayCell[]>(() => {
    const { year, month } = this.view();
    const today = this.store.today();
    const byDate = new Map<IsoDate, Charge[]>();
    for (const c of this.charges()) byDate.set(c.date, [...(byDate.get(c.date) ?? []), c]);
    return Array.from({ length: daysInMonth(year, month) }, (_, i) => {
      const date = makeIsoDate(year, month, i + 1);
      const charges = byDate.get(date) ?? [];
      return {
        date,
        day: i + 1,
        charges,
        totalCents: charges.reduce((s, c) => s + c.expense.amountCents, 0),
        isToday: date === today,
        isPast: date < today,
      };
    });
  });

  /** Día seleccionado; al cambiar de mes se reinicia al primer día con cargos. */
  protected readonly selected = linkedSignal<IsoDate | null>(() => {
    const today = this.store.today();
    const days = this.days();
    return (
      days.find((d) => d.date === today)?.date ?? days.find((d) => d.charges.length)?.date ?? null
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

  protected isPaid(c: Charge): boolean {
    return this.paidKeys().has(chargeKey(c.expense.id, c.date));
  }

  /** "Netflix y Móvil (pagado)" para lectores de pantalla. */
  protected names(d: DayCell): string {
    return d.charges.map((c) => c.expense.name + (this.isPaid(c) ? ' (pagado)' : '')).join(', ');
  }

  /**
   * Letras de la palabra más larga (máx. 10): con eso se calcula el tamaño de letra de la
   * etiqueta en el móvil. Los nombres de varias palabras pasan a dos líneas.
   */
  protected tagLength(name: string): number {
    return Math.min(10, Math.max(3, ...name.split(/\s+/).map((w) => w.length)));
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
