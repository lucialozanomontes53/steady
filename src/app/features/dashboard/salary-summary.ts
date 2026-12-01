import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FinanceStore } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { MonthLabelPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

/** Bloque superior: sueldo y día de cobro editables con un toque, y los tres cubos. */
@Component({
  selector: 'app-salary-summary',
  imports: [MoneyPipe, MonthLabelPipe, ShortDatePipe],
  templateUrl: './salary-summary.html',
  styleUrl: './salary-summary.css',
})
export class SalarySummary {
  protected readonly store = inject(FinanceStore);
  protected readonly editing = signal(false);
  protected readonly draft = signal('');
  /** Día de cobro en edición (1 = mes natural). */
  protected readonly dayDraft = signal(1);
  /** La cuadrícula de días solo se abre al tocar «Día de cobro». */
  protected readonly pickingDay = signal(false);
  protected readonly paydayHint = computed(() => {
    const d = this.dayDraft();
    if (d === 1) return 'Tu mes va del 1 al último día.';
    const note = d >= 29 ? ' En meses más cortos, desde el último día.' : '';
    return `Tu mes va del ${d} al ${d - 1} del mes siguiente.${note}`;
  });
  protected readonly days = Array.from({ length: 31 }, (_, i) => i + 1);
  protected readonly invalid = computed(() => parseEuroInput(this.draft()) === null);
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('salaryInput');

  /** Proporciones de la barra (sobre el sueldo, o sobre el total si se excede). */
  protected readonly bar = computed(() => {
    const fixed = this.store.fixedCents();
    const savings = this.store.savingsCents();
    const leisure = Math.max(0, this.store.leisureBudgetCents());
    const total = Math.max(this.store.incomeCents(), fixed + savings, 1);
    const pct = (v: number) => `${(v / total) * 100}%`;
    return { fixed: pct(fixed), savings: pct(savings), leisure: pct(leisure) };
  });

  protected startEdit(): void {
    this.draft.set(centsToInput(this.store.salaryCents()));
    this.dayDraft.set(this.store.salaryDay() ?? 1);
    this.pickingDay.set(false);
    this.editing.set(true);
    queueMicrotask(() => this.input()?.nativeElement.select());
  }

  protected pickDay(day: number): void {
    this.dayDraft.set(day);
    this.pickingDay.set(false);
  }

  protected save(): void {
    const cents = parseEuroInput(this.draft());
    if (cents === null) return;
    this.store.setSalary(cents);
    this.store.setSalaryDay(this.dayDraft() === 1 ? null : this.dayDraft());
    this.editing.set(false);
  }

  protected cancel(): void {
    this.editing.set(false);
  }
}
