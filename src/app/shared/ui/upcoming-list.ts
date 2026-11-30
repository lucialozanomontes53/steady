import { Component, computed, input } from '@angular/core';
import { UpcomingCharge } from '../../core/models/finance.models';
import { MoneyPipe } from '../pipes/money.pipe';
import { ShortDatePipe } from '../pipes/dates.pipe';

/** Lista de próximos cargos ordenada por cercanía, con su cuenta atrás. */
@Component({
  selector: 'app-upcoming-list',
  imports: [MoneyPipe, ShortDatePipe],
  template: `
    @if (items().length) {
      <ul class="list">
        @for (c of items(); track c.expense.id) {
          <li>
            <span
              class="badge"
              [class.today]="c.daysLeft === 0"
              [class.soon]="c.daysLeft > 0 && c.remind"
            >
              {{ c.countdown }}
            </span>
            <div class="grow">
              <div class="ellipsis">{{ c.expense.name }}</div>
              <div class="muted small">{{ c.date | shortDate }}</div>
            </div>
            <span class="amount">{{ c.expense.amountCents | money }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="empty">No hay cargos programados.</p>
    }
  `,
})
export class UpcomingList {
  readonly charges = input.required<UpcomingCharge[]>();
  readonly limit = input<number | null>(null);

  protected readonly items = computed(() => {
    const limit = this.limit();
    return limit ? this.charges().slice(0, limit) : this.charges();
  });
}
