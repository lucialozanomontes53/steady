import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStore } from '../../core/state/finance.store';
import { nextPeriod } from '../../core/utils/date.utils';
import { MonthLabelPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { peopleLabel } from '../../shared/ui/labels';
import { AlertList } from '../../shared/ui/alert-list';
import { MonthSpends } from './month-spends';
import { MonthCharges } from './month-charges';
import { MonthIncomes } from './month-incomes';
import { SalarySummary } from './salary-summary';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    MoneyPipe,
    MonthLabelPipe,
    AlertList,
    MonthSpends,
    MonthCharges,
    MonthIncomes,
    SalarySummary,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  protected readonly store = inject(FinanceStore);
  protected readonly confirmingNewMonth = signal(false);
  protected readonly nextPeriod = nextPeriod;
  protected readonly peopleLabel = peopleLabel;
  protected readonly unpaidCount = computed(
    () => this.store.monthCharges().length - this.store.paidChargesCount(),
  );

  protected newMonth(): void {
    this.store.startNewMonth();
    this.confirmingNewMonth.set(false);
  }
}
