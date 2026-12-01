import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStore } from '../../core/state/finance.store';
import { countdownLabel } from '../../core/utils/date.utils';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { UpcomingList } from '../../shared/ui/upcoming-list';

/**
 * Cargos fijos del mes abierto: cuenta atrás de los pendientes y un check para marcarlos
 * como pagados (se guarda en `currentMonth.paidCharges` y pasa al historial). Debajo, los
 * próximos cargos que ya caen en el mes siguiente.
 */
@Component({
  selector: 'app-month-charges',
  imports: [RouterLink, MoneyPipe, ShortDatePipe, UpcomingList],
  template: `
    <section class="card" aria-labelledby="charges-title">
      <div class="section-head">
        <h2 id="charges-title" class="section-title">Cargos del mes</h2>
        <a routerLink="/calendario" class="muted small">Ver calendario</a>
      </div>

      @if (store.monthCharges().length) {
        <div class="status">
          <span class="muted small nowrap">
            {{ store.paidChargesCount() }} de {{ store.monthCharges().length }} pagados
          </span>
          <div
            class="progress"
            role="progressbar"
            aria-label="Cargos pagados"
            [attr.aria-valuenow]="store.paidChargesCount()"
            aria-valuemin="0"
            [attr.aria-valuemax]="store.monthCharges().length"
          >
            @for (c of store.monthCharges(); track c.key) {
              <span [class.done]="c.paid"></span>
            }
          </div>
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
                <div class="muted small meta">
                  @if (c.paid) {
                    Pagado
                  } @else {
                    <span
                      class="badge"
                      [class.today]="c.daysLeft <= 0"
                      [class.soon]="c.daysLeft > 0 && c.remind"
                      >{{ when(c.daysLeft) }}</span
                    >
                    {{ c.date | shortDate }}
                  }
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
      } @else if (!store.upcomingCharges().length) {
        <p class="empty">
          Añade tus gastos fijos en <a routerLink="/plan">Plan</a> para ver aquí la cuenta atrás.
        </p>
      } @else {
        <p class="empty">Este mes no tienes cargos.</p>
      }

      @if (store.upcomingAfterPeriod().length) {
        <h3 class="section-title sub">Después</h3>
        <app-upcoming-list [charges]="store.upcomingAfterPeriod()" [limit]="3" />
      }
    </section>
  `,
  styles: `
    .nowrap {
      white-space: nowrap;
    }

    /* Un tramo por cargo: se rellena al marcarlo, igual que el "X de Y pagados". */
    .status {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 4px;
    }

    .progress {
      flex: 1;
      display: flex;
      gap: 4px;
    }

    .progress span {
      flex: 1;
      height: 4px;
      border-radius: 999px;
      background: var(--surface-2);
      transition: background 0.2s ease;
    }

    .progress span.done {
      background: var(--accent);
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

    .meta {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
    }

    .meta .badge {
      padding: 0 8px;
      font-size: 0.72rem;
    }

    .sub {
      margin-top: 20px;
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

  /** "Hoy", "Mañana", "En 3 días" o, si la fecha ya pasó sin marcarlo, "Ayer" / "Hace 2 días". */
  protected when(daysLeft: number): string {
    if (daysLeft === -1) return 'Ayer';
    if (daysLeft < -1) return `Hace ${-daysLeft} días`;
    return countdownLabel(daysLeft);
  }
}
