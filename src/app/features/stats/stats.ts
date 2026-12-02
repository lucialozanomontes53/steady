import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MonthKey } from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import { formatMonth, parseMonthKey } from '../../core/utils/date.utils';
import { formatRoundCents } from '../../core/utils/money';
import {
  CategoryTotal,
  Delta,
  MonthStat,
  delta,
  projectMonths,
  projectYearEnd,
  savingsRate,
  yearStat,
  yearsOf,
} from '../../core/utils/stats.utils';
import { MonthLabelPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../shared/ui/labels';

export type StatsView = 'mes' | 'ano' | 'prevision';

/** Iniciales de los meses para el eje de las gráficas. */
const MONTH_INITIALS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
/** Importes de la simulación «¿y si ahorras más al mes?» (céntimos). */
const EXTRA_OPTIONS = [2500, 5000, 10000, 20000];

/** Fila de categoría con su barra ya escalada y la variación respecto al mes anterior. */
interface CategoryRow extends CategoryTotal {
  width: number;
  delta: Delta | null;
}

/** Una columna de la gráfica «mes a mes» (alturas en % de la más alta). */
interface YearColumn {
  index: number;
  initial: string;
  stat: MonthStat | null;
  fixed: number;
  spent: number;
  saved: number;
}

/**
 * Estadísticas: mes, año y previsión de ahorro. Todo se calcula a partir del historial
 * (meses cerrados) y del mes abierto; aquí solo se elige qué mirar.
 * Gráficas propias en CSS: columnas finas, sin librerías.
 */
@Component({
  selector: 'app-stats',
  imports: [RouterLink, MoneyPipe, MonthLabelPipe],
  templateUrl: './stats.html',
  styleUrl: './stats.css',
})
export class Stats {
  protected readonly store = inject(FinanceStore);
  protected readonly labels = CATEGORY_LABELS;
  protected readonly colors = CATEGORY_COLORS;
  protected readonly extraOptions = EXTRA_OPTIONS;

  /** `?vista=` en la URL (el acceso del Resumen abre la previsión). */
  readonly vista = input<string>();
  protected readonly view = linkedSignal<StatsView>(() => {
    const v = this.vista();
    return v === 'ano' || v === 'prevision' ? v : 'mes';
  });

  // ---------------------------------------------------------------------------
  // Mes
  // ---------------------------------------------------------------------------

  protected readonly stats = this.store.monthStats;

  /** Mes que se mira (por defecto el abierto). */
  protected readonly period = linkedSignal<MonthKey>(() => this.store.period());

  private readonly monthIndex = computed(() => {
    const i = this.stats().findIndex((s) => s.period === this.period());
    return i >= 0 ? i : this.stats().length - 1;
  });

  protected readonly month = computed(() => this.stats()[this.monthIndex()]);
  protected readonly prevMonth = computed(() => this.stats()[this.monthIndex() - 1] ?? null);
  protected readonly hasPrevMonth = computed(() => this.monthIndex() > 0);
  protected readonly hasNextMonth = computed(() => this.monthIndex() < this.stats().length - 1);

  /** «nov» del mes con el que se compara. */
  protected readonly prevShort = computed(() => {
    const prev = this.prevMonth();
    return prev ? formatMonth(prev.period).split(' ')[0].slice(0, 3) : '';
  });

  /** Reparto de lo que entró: fijos, gastos, apartado y lo que sobró (en %). */
  protected readonly split = computed(() => {
    const m = this.month();
    const parts = {
      fixed: m.fixedCents,
      spent: m.spentCents,
      setAside: Math.max(0, Math.min(m.setAsideCents, m.savedCents)),
      leftover: Math.max(0, m.leftoverCents),
    };
    const total = parts.fixed + parts.spent + parts.setAside + parts.leftover;
    const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);
    return {
      fixed: pct(parts.fixed),
      spent: pct(parts.spent),
      setAside: pct(parts.setAside),
      leftover: pct(parts.leftover),
    };
  });

  protected readonly monthRate = computed(() =>
    savingsRate(this.month().savedCents, this.month().incomeCents),
  );

  protected readonly monthDeltas = computed(() => {
    const m = this.month();
    const p = this.prevMonth();
    if (!p) return null;
    return {
      income: delta(m.incomeCents, p.incomeCents),
      fixed: delta(m.fixedCents, p.fixedCents),
      spent: delta(m.spentCents, p.spentCents),
      saved: delta(m.savedCents, p.savedCents),
    };
  });

  protected readonly monthCategories = computed<CategoryRow[]>(() => {
    const prev = new Map(this.prevMonth()?.byCategory.map((c) => [c.category, c.cents]) ?? []);
    const hasPrev = this.prevMonth() !== null;
    return this.categoryRows(this.month().byCategory, (c) =>
      hasPrev ? delta(c.cents, prev.get(c.category) ?? 0) : null,
    );
  });

  protected stepMonth(step: number): void {
    const target = this.stats()[this.monthIndex() + step];
    if (target) this.period.set(target.period);
  }

  // ---------------------------------------------------------------------------
  // Año
  // ---------------------------------------------------------------------------

  protected readonly years = computed(() => yearsOf(this.stats()));
  protected readonly year = linkedSignal(() => parseMonthKey(this.store.period()).year);
  protected readonly yearData = computed(() => yearStat(this.stats(), this.year()));
  protected readonly hasPrevYear = computed(() => this.years()[0] < this.year());
  protected readonly hasNextYear = computed(() => this.years().at(-1)! > this.year());
  protected readonly yearRate = computed(() =>
    savingsRate(this.yearData().savedCents, this.yearData().incomeCents),
  );

  protected readonly yearColumns = computed<YearColumn[]>(() => {
    const months = this.yearData().months;
    const max = Math.max(1, ...months.map((m) => m?.incomeCents ?? 0));
    const h = (v: number) => (Math.max(0, v) / max) * 100;
    return months.map((stat, index) => ({
      index,
      initial: MONTH_INITIALS[index],
      stat,
      fixed: stat ? h(stat.fixedCents) : 0,
      spent: stat ? h(stat.spentCents) : 0,
      saved: stat ? h(stat.savedCents) : 0,
    }));
  });

  /** Columna tocada (por defecto, el último mes con datos). */
  protected readonly pickedColumn = linkedSignal<number>(() => {
    this.year();
    const months = this.yearData().months;
    for (let i = 11; i >= 0; i--) if (months[i]) return i;
    return -1;
  });
  protected readonly picked = computed(() => this.yearData().months[this.pickedColumn()] ?? null);

  protected readonly yearCategories = computed(() =>
    this.categoryRows(this.yearData().byCategory, () => null),
  );

  protected stepYear(step: number): void {
    const target = this.year() + step;
    if (this.years().includes(target)) this.year.set(target);
    else {
      // Saltar años sin datos.
      const list =
        step > 0
          ? this.years().filter((y) => y > this.year())
          : this.years()
              .filter((y) => y < this.year())
              .reverse();
      if (list.length) this.year.set(list[0]);
    }
  }

  /** Desde el año, abrir ese mes en la vista «Mes». */
  protected openMonth(stat: MonthStat): void {
    this.period.set(stat.period);
    this.view.set('mes');
  }

  // ---------------------------------------------------------------------------
  // Previsión
  // ---------------------------------------------------------------------------

  protected readonly rhythm = this.store.savingsRhythm;
  protected readonly yearEnd = this.store.yearEnd;

  /** Simulación abierta y cuánto más se ahorraría al mes. */
  protected readonly simulating = signal(false);
  protected readonly extra = signal(EXTRA_OPTIONS[1]);
  private readonly activeExtra = computed(() => (this.simulating() ? this.extra() : 0));

  protected readonly projection = computed(() => {
    const points = projectMonths(
      this.store.period(),
      Math.max(0, this.rhythm().monthlyCents),
      this.activeExtra(),
    );
    const max = Math.max(1, ...points.map((p) => p.baseCents + p.extraCents));
    return points.map((p, i) => {
      const { year, month } = parseMonthKey(p.period);
      return {
        ...p,
        initial: MONTH_INITIALS[month - 1],
        /** Primer mes de un año nuevo: se marca con el año debajo. */
        newYear: i > 0 && month === 1 ? year : null,
        base: (p.baseCents / max) * 100,
        extra: (p.extraCents / max) * 100,
      };
    });
  });

  protected readonly in12Months = computed(() => Math.max(0, this.rhythm().monthlyCents) * 12);
  protected readonly planIn12Months = computed(() => this.store.savingsCents() * 12);

  protected readonly simulated = computed(() => {
    const monthly = Math.max(0, this.rhythm().monthlyCents) + this.extra();
    const end = projectYearEnd(this.stats(), this.store.period(), monthly);
    return { in12Months: monthly * 12, yearEnd: end.totalCents };
  });

  protected toggleSimulation(): void {
    this.simulating.update((open) => !open);
  }

  // ---------------------------------------------------------------------------
  // Utilidades de plantilla
  // ---------------------------------------------------------------------------

  /** «+45 €», «−12 €» o «igual». */
  protected deltaText(d: Delta): string {
    if (Math.abs(d.cents) < 100) return 'igual';
    const sign = d.cents > 0 ? '+' : '−';
    return `${sign}${formatRoundCents(Math.abs(d.cents))}`;
  }

  protected monthsLabel(n: number): string {
    return n === 1 ? '1 mes' : `${n} meses`;
  }

  private categoryRows(
    items: CategoryTotal[],
    compare: (c: CategoryTotal) => Delta | null,
  ): CategoryRow[] {
    const max = Math.max(1, ...items.map((c) => c.cents));
    return items.map((c) => ({ ...c, width: (c.cents / max) * 100, delta: compare(c) }));
  }
}
