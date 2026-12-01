import { Component, inject } from '@angular/core';
import { FinanceStore } from '../../core/state/finance.store';
import { MonthLabelPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

/**
 * Cargos fijos del mes abierto con un check para marcarlos como pagados.
 * Lo marcado se guarda por mes (`currentMonth.paidCharges`) y pasa al historial.
 */
@Component({
  selector: 'app-month-charges',
  imports: [MoneyPipe, MonthLabelPipe, ShortDatePipe],
  template: `
    @if (store.monthCharges().length) {
      <section class="card" aria-labelledby="paid-title">
        <div class="section-head">
          <h2 id="paid-title" class="section-title">Pagos de {{ store.period() | monthLabel }}</h2>
          <span class="muted small">
            {{ store.paidChargesCount() }} de {{ store.monthCharges().length }} pagados
          </span>
        </div>

        <div
          class="progress"
          role="progressbar"
          aria-label="Gastos fijos pagados"
          [attr.aria-valuenow]="store.paidFixedCents()"
          aria-valuemin="0"
          [attr.aria-valuemax]="store.fixedCents()"
        >
          <span [style.width.%]="progress()"></span>
        </div>

        <ul class="list">
          @for (c of store.monthCharges(); track c.key) {
            <li [class.paid]="c.paid">
              <button
                type="button"
                class="check"
                [attr.aria-pressed]="c.paid"
                [attr.aria-label]="(c.paid ? 'Desmarcar ' : 'Marcar como pagado ') + c.expense.name"
                (click)="store.toggleChargePaid(c.expense.id, c.date)"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </button>
              <div class="grow">
                <div class="ellipsis name">{{ c.expense.name }}</div>
                <div class="muted small">
                  {{ c.paid ? 'Pagado' : (c.date | shortDate) }}
                </div>
              </div>
              <span class="amount">{{ c.expense.amountCents | money }}</span>
            </li>
          }
        </ul>

        <p class="foot muted small">
          @if (store.unpaidFixedCents() > 0) {
            Quedan <strong class="amount">{{ store.unpaidFixedCents() | money }}</strong> por pagar
          } @else {
            Todo pagado este mes
          }
        </p>
      </section>
    }
  `,
  styles: `
    .progress {
      height: 4px;
      border-radius: 999px;
      background: var(--surface-2);
      overflow: hidden;
      margin-bottom: 4px;
    }

    .progress span {
      display: block;
      height: 100%;
      background: var(--fixed);
      border-radius: inherit;
      transition: width 0.25s ease;
    }

    .check {
      flex: none;
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 999px;
      border: 1.5px solid var(--border);
      background: transparent;
      color: transparent;
      cursor: pointer;
      transition:
        background 0.15s,
        border-color 0.15s,
        color 0.15s;
    }

    .check:hover {
      border-color: var(--muted);
    }

    .check:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .paid .check {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--surface);
    }

    .paid .name,
    .paid .amount {
      color: var(--muted);
    }

    .foot {
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }

    .foot strong {
      color: var(--text);
      font-weight: 600;
    }
  `,
})
export class MonthCharges {
  protected readonly store = inject(FinanceStore);

  protected progress(): number {
    const total = this.store.fixedCents();
    return total > 0 ? (this.store.paidFixedCents() / total) * 100 : 0;
  }
}
