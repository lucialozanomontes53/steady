import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinanceStore } from '../../core/state/finance.store';
import { countdownLabel } from '../../core/utils/date.utils';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

/**
 * Cargos fijos del mes abierto: a la vista solo los pendientes, con su cuenta atrás y un check
 * para marcarlos como pagados (se guarda en `currentMonth.paidCharges` y pasa al historial).
 * Los pagados quedan plegados en «Ver N pagados»; los del mes siguiente, en el Calendario.
 */
@Component({
  selector: 'app-month-charges',
  imports: [RouterLink, MoneyPipe, ShortDatePipe],
  template: `
    <section class="card" aria-labelledby="charges-title">
      <div class="section-head">
        <h2 id="charges-title" class="section-title">Cargos del mes</h2>
        @if (store.monthCharges().length) {
          <span class="muted small">
            @if (store.unpaidFixedCents() > 0) {
              Quedan <strong class="amount">{{ store.unpaidFixedCents() | money }}</strong>
            } @else {
              Todo pagado
            }
          </span>
        }
      </div>

      @if (store.monthCharges().length) {
        <ul class="list">
          @for (c of visible(); track c.key) {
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

        @if (paidCount() && paidCount() < store.monthCharges().length) {
          <button
            type="button"
            class="btn btn-ghost muted more"
            [attr.aria-expanded]="showPaid()"
            (click)="showPaid.set(!showPaid())"
          >
            {{ showPaid() ? 'Ocultar pagados' : 'Ver ' + paidLabel() }}
          </button>
        }
      } @else if (!store.upcomingCharges().length) {
        <p class="empty">
          Añade tus gastos fijos en <a routerLink="/plan">Plan</a> para ver aquí la cuenta atrás.
        </p>
      } @else {
        <p class="empty">Este mes no tienes cargos.</p>
      }
    </section>
  `,
  styles: `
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

    .section-head strong {
      color: var(--text);
      font-weight: 600;
    }

    .more {
      width: 100%;
      margin-top: 4px;
      min-height: 36px;
      font-size: 0.85rem;
    }
  `,
})
export class MonthCharges {
  protected readonly store = inject(FinanceStore);
  /** Los pagados se pliegan: a la vista solo queda lo pendiente. */
  protected readonly showPaid = signal(false);
  protected readonly paidCount = computed(
    () => this.store.monthCharges().filter((c) => c.paid).length,
  );
  protected readonly paidLabel = computed(() =>
    this.paidCount() === 1 ? '1 pagado' : `${this.paidCount()} pagados`,
  );
  /** Con todo pagado se ven todos (con su check); si no, solo los pendientes. */
  protected readonly visible = computed(() => {
    const all = this.store.monthCharges();
    const pending = all.filter((c) => !c.paid);
    return this.showPaid() || !pending.length ? all : pending;
  });

  /** "Hoy", "Mañana", "En 3 días" o, si la fecha ya pasó sin marcarlo, "Ayer" / "Hace 2 días". */
  protected when(daysLeft: number): string {
    if (daysLeft === -1) return 'Ayer';
    if (daysLeft < -1) return `Hace ${-daysLeft} días`;
    return countdownLabel(daysLeft);
  }
}
