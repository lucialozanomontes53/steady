import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { FinanceStore } from '../../core/state/finance.store';
import { diffDays } from '../../core/utils/date.utils';
import { parseEuroInput } from '../../core/utils/money';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

interface IncomeDraft {
  source: string;
  amount: string;
  date: string;
}

/**
 * Ingresos del mes: el sueldo (con un check para marcar el día en que llegó) y los
 * ingresos extra con su origen. Los extra suman a lo que queda para el ocio.
 */
@Component({
  selector: 'app-month-incomes',
  imports: [FormField, MoneyPipe, ShortDatePipe],
  template: `
    <section class="card" aria-labelledby="incomes-title">
      <div class="section-head">
        <h2 id="incomes-title" class="section-title">Ingresos del mes</h2>
        <span class="muted small amount">Entrado {{ store.receivedIncomeCents() | money }}</span>
      </div>

      <ul class="list salary-row">
        <li [class.received]="store.salaryReceivedOn()">
          <button
            type="button"
            class="check"
            [attr.aria-pressed]="!!store.salaryReceivedOn()"
            [attr.aria-label]="store.salaryReceivedOn() ? 'Desmarcar sueldo cobrado' : 'Marcar sueldo como cobrado'"
            (click)="toggleReceived()"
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
            <div class="ellipsis">Sueldo</div>
            <div class="muted small meta">
              @if (store.salaryReceivedOn(); as received) {
                <label class="date-pick">
                  Cobrado el <span class="date-text">{{ received | shortDate }}</span>
                  <input
                    #receivedInput
                    type="date"
                    (click)="openPicker(receivedInput)"
                    aria-label="Cambiar el día en que llegó el sueldo"
                    [value]="received"
                    (change)="receivedInput.value && store.setSalaryReceived(receivedInput.value)"
                  />
                </label>
              } @else if (store.expectedSalaryDate(); as expected) {
                <span class="badge" [class.today]="daysToSalary()! <= 0">{{ salaryWhen() }}</span>
                {{ expected | shortDate }}
              } @else {
                Márcalo cuando llegue
              }
            </div>
          </div>
          <span class="amount income">+{{ store.salaryCents() | money }}</span>
        </li>
      </ul>

      <h3 class="section-title sub">Ingresos extra</h3>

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
        <input
          class="input"
          type="date"
          aria-label="Fecha"
          [min]="store.periodBounds().first"
          [max]="store.periodBounds().last"
          [class.invalid]="incomeForm.date().invalid()"
          [formField]="incomeForm.date"
        />
        <button type="submit" class="btn btn-primary">Añadir</button>
      </form>

      @if (store.incomes().length) {
        <ul class="list">
          @for (item of store.incomes(); track item.id) {
            <li>
              <div class="grow">
                <div class="ellipsis">{{ item.source }}</div>
                <div class="muted small">{{ item.date | shortDate }}</div>
              </div>
              <span class="amount income">+{{ item.amountCents | money }}</span>
              <button
                type="button"
                class="icon-btn"
                (click)="store.removeIncome(item.id)"
                [attr.aria-label]="'Eliminar ' + item.source"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          }
        </ul>
      } @else {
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
        grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)) auto;
      }
      .quick-add .source,
      .quick-add .btn {
        grid-column: auto;
      }
    }
    .salary-row {
      margin-bottom: 4px;
    }
    .income {
      color: var(--accent);
    }
    .sub {
      margin-top: 16px;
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
    /* El texto de la fecha abre el selector nativo (input invisible encima). */
    .date-pick {
      position: relative;
      cursor: pointer;
    }
    .date-text {
      color: var(--text);
      text-decoration: underline dotted;
      text-underline-offset: 3px;
    }
    .date-pick input {
      position: absolute;
      inset: 0;
      display: block;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      opacity: 0;
      font-size: 16px;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
    }
    .date-pick input::-webkit-calendar-picker-indicator {
      position: absolute;
      inset: 0;
      width: auto;
      height: auto;
      margin: 0;
      padding: 0;
      cursor: pointer;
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
    .received .check {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--surface);
    }
  `,
})
export class MonthIncomes {
  protected readonly store = inject(FinanceStore);

  protected readonly daysToSalary = computed(() => {
    const expected = this.store.expectedSalaryDate();
    return expected ? diffDays(this.store.today(), expected) : null;
  });

  /** "Hoy", "Mañana", "En 3 días" o "Hace 2 días" si ya tocaba y no está marcado. */
  protected readonly salaryWhen = computed(() => {
    const days = this.daysToSalary() ?? 0;
    if (days === 0) return 'Hoy';
    if (days === 1) return 'Mañana';
    if (days > 1) return `En ${days} días`;
    return days === -1 ? 'Ayer' : `Hace ${-days} días`;
  });

  private readonly model = signal<IncomeDraft>(this.emptyDraft());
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

  /** Al marcarlo se guarda hoy como día de cobro (se puede cambiar después). */
  protected toggleReceived(): void {
    if (this.store.salaryReceivedOn()) {
      this.store.setSalaryReceived(null);
      return;
    }
    const today = this.store.today();
    this.store.setSalaryReceived(today > this.store.periodBounds().last ? this.store.periodBounds().last : today);
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.incomeForm, async () => {
      const { source, amount, date } = this.model();
      this.store.addIncome(source, parseEuroInput(amount) ?? 0, date);
      this.model.set(this.emptyDraft());
      this.incomeForm().reset();
      return undefined;
    });
  }

  /** En escritorio el selector solo se abre desde el icono: lo abrimos al tocar toda la fila. */
  protected openPicker(input: HTMLInputElement): void {
    try {
      input.showPicker();
    } catch {
      // Navegadores sin showPicker: ya lo abre el propio toque.
    }
  }
}
