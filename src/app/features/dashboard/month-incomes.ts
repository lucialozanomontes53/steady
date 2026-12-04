import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { FinanceStore } from '../../core/state/finance.store';
import { parseEuroInput } from '../../core/utils/money';
import { ShortDatePipe, DmyPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { SwipeRow } from '../../shared/ui/swipe-row';

interface IncomeDraft {
  source: string;
  amount: string;
  date: string;
}

/**
 * Ingresos extra del mes (aparte del sueldo, que se edita arriba) con su origen.
 * Suman a lo que queda para el ocio y al total del mes.
 */
@Component({
  selector: 'app-month-incomes',
  imports: [DmyPipe, FormField, MoneyPipe, ShortDatePipe, SwipeRow],
  template: `
    <section class="card" aria-labelledby="incomes-title">
      <div class="section-head head-row">
        <h2 id="incomes-title" class="section-title">Ingresos extra</h2>
        @if (store.extraIncomeCents() > 0) {
          <span class="small amount income">+{{ store.extraIncomeCents() | money }}</span>
        }
        <button
          type="button"
          class="icon-btn add-btn"
          [class.open]="adding()"
          [attr.aria-expanded]="adding()"
          [attr.aria-label]="adding() ? 'Cerrar' : 'Añadir ingreso extra'"
          (click)="adding.set(!adding())"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      @if (adding()) {
        <form class="quick-add" (submit)="add($event)">
          <input
            class="input source"
            placeholder="De dónde viene (Vinted, un extra…)"
            aria-label="De dónde viene"
            list="income-sources"
            [formField]="incomeForm.source"
          />
          <datalist id="income-sources">
            @for (s of store.knownIncomeSources(); track s) {
              <option [value]="s"></option>
            }
          </datalist>
          <input
            class="input"
            placeholder="0,00 €"
            inputmode="decimal"
            aria-label="Importe en euros"
            [class.invalid]="incomeForm.amount().touched() && incomeForm.amount().invalid()"
            [formField]="incomeForm.amount"
          />
          <span class="input date-field" [class.invalid]="incomeForm.date().invalid()">
            @if (incomeForm.date().value(); as d) {
              <span>{{ d | dmy }}</span>
            } @else {
              <span class="placeholder">dd/mm/aaaa</span>
            }
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4" />
            </svg>
            <input
              type="date"
              aria-label="Fecha"
              [min]="store.periodBounds().first"
              [max]="store.periodBounds().last"
              [formField]="incomeForm.date"
            />
          </span>
          <button type="submit" class="btn btn-primary">Añadir</button>
        </form>
      }

      @if (store.incomes().length) {
        <ul class="list">
          @for (item of store.incomes(); track item.id) {
            <li
              appSwipeRow
              [deleteLabel]="'Eliminar ' + item.source"
              (swipeDelete)="store.removeIncome(item.id)"
            >
              <div class="grow">
                <div class="ellipsis">{{ item.source }}</div>
                <div class="muted small">{{ item.date | shortDate }}</div>
              </div>
              <span class="amount income">+{{ item.amountCents | money }}</span>
            </li>
          }
        </ul>
      } @else if (adding()) {
        <p class="empty">Lo que entre aparte del sueldo suma a tu ocio del mes.</p>
      }
    </section>
  `,
  styles: `
    .quick-add {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 8px;
    }
    .quick-add .source,
    .quick-add .btn {
      grid-column: 1 / -1;
    }
    @media (min-width: 560px) {
      .quick-add {
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(max-content, 1fr) auto;
      }
      .quick-add .source,
      .quick-add .btn {
        grid-column: auto;
      }
    }
    .income {
      color: var(--accent);
    }
  `,
})
export class MonthIncomes {
  protected readonly store = inject(FinanceStore);
  /** El formulario solo se abre con el «+» de la cabecera. */
  protected readonly adding = signal(false);

  private readonly model = signal<IncomeDraft>(this.emptyDraft());

  /** Si cambia el mes abierto (p. ej. al elegir el día de cobro), la fecha vuelve a hoy. */
  private readonly keepDateInPeriod = effect(() => {
    const { first, last } = this.store.periodBounds();
    const today = this.store.today();
    const date = today < first ? first : today > last ? last : today;
    untracked(() => this.model.update((m) => ({ ...m, date })));
  });
  protected readonly incomeForm = form(this.model, (path) => {
    required(path.source);
    validate(path.amount, ({ value }) => {
      const cents = parseEuroInput(value());
      return cents && cents > 0 ? null : { kind: 'amount', message: 'Importe no válido' };
    });
    validate(path.date, ({ value }) => {
      const { first, last } = this.store.periodBounds();
      const date = value();
      return date && date >= first && date <= last
        ? null
        : { kind: 'date', message: 'Fecha fuera del mes' };
    });
  });

  /** Hoy, dentro de los límites del mes abierto. */
  private clampToPeriod(date: string): string {
    const { first, last } = this.store.periodBounds();
    return date < first ? first : date > last ? last : date;
  }

  private emptyDraft(): IncomeDraft {
    return { source: '', amount: '', date: this.clampToPeriod(this.store.today()) };
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.incomeForm, async () => {
      const { source, amount, date } = this.model();
      this.store.addIncome(source, parseEuroInput(amount) ?? 0, date);
      this.model.set(this.emptyDraft());
      this.incomeForm().reset();
      this.adding.set(false);
      return undefined;
    });
  }
}
