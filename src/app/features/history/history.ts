import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MonthKey, MonthSnapshot } from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import { MonthLabelPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../shared/ui/labels';

/** Mes cerrado con lo que se muestra ya calculado. */
interface MonthRow extends MonthSnapshot {
  leisureLeftCents: number;
  paidCount: number;
  overLeisure: boolean;
}

/**
 * Historial: meses cerrados con "Nuevo mes", el más reciente arriba.
 * Cada mes se despliega para ver el reparto, qué cargos se pagaron y los gastos puntuales.
 */
@Component({
  selector: 'app-history',
  imports: [RouterLink, MoneyPipe, MonthLabelPipe, ShortDatePipe],
  templateUrl: './history.html',
  styleUrl: './history.css',
})
export class History {
  protected readonly store = inject(FinanceStore);

  /** Mes desplegado (solo uno a la vez para no alargar la página). */
  protected readonly open = signal<MonthKey | null>(null);
  protected readonly labels = CATEGORY_LABELS;
  protected readonly colors = CATEGORY_COLORS;

  protected readonly months = computed<MonthRow[]>(() =>
    this.store.historyDesc().map((h) => ({
      ...h,
      leisureLeftCents: h.leisureBudgetCents - h.leisureSpentCents,
      paidCount: h.charges.filter((c) => c.paid).length,
      overLeisure: h.leisureSpentCents > h.leisureBudgetCents,
      leisure: [...h.leisure].sort((a, b) => b.date.localeCompare(a.date)),
    })),
  );

  protected readonly totalSavedCents = computed(() =>
    this.months().reduce((sum, m) => sum + m.savingsCents, 0),
  );

  protected toggle(period: MonthKey): void {
    this.open.update((current) => (current === period ? null : period));
  }
}
