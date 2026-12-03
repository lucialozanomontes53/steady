import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStore } from '../../core/state/finance.store';
import { nextPeriod } from '../../core/utils/date.utils';
import { MonthLabelPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { peopleLabel } from '../../shared/ui/labels';
import { AlertList } from '../../shared/ui/alert-list';
import { CloseMonth } from './close-month';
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
    CloseMonth,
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
  /** Dónde se está cerrando el mes: en el aviso de arriba o abajo del todo. */
  protected readonly closing = signal<'top' | 'bottom' | null>(null);
  protected readonly nextPeriod = nextPeriod;
  protected readonly peopleLabel = peopleLabel;
}
