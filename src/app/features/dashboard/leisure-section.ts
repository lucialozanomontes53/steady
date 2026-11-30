import { Component, inject, signal } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { FinanceStore } from '../../core/state/finance.store';
import { parseEuroInput } from '../../core/utils/money';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

interface LeisureDraft {
  concept: string;
  amount: string;
}

const EMPTY: LeisureDraft = { concept: '', amount: '' };

/** Registro rápido de gastos de ocio del mes. */
@Component({
  selector: 'app-leisure-section',
  imports: [FormField, MoneyPipe, ShortDatePipe],
  template: `
    <section class="card" aria-labelledby="leisure-title">
      <div class="section-head">
        <h2 id="leisure-title" class="section-title">Ocio del mes</h2>
        <span class="muted small amount">Gastado {{ store.leisureSpentCents() | money }}</span>
      </div>

      <form class="quick-add" (submit)="add($event)">
        <input
          class="input"
          placeholder="Concepto"
          aria-label="Concepto"
          [formField]="leisureForm.concept"
        />
        <input
          class="input amount-input"
          placeholder="0,00 €"
          inputmode="decimal"
          aria-label="Importe en euros"
          [class.invalid]="leisureForm.amount().touched() && leisureForm.amount().invalid()"
          [formField]="leisureForm.amount"
        />
        <button type="submit" class="btn btn-primary">Añadir</button>
      </form>

      @if (store.leisure().length) {
        <ul class="list">
          @for (item of store.leisure(); track item.id) {
            <li>
              <div class="grow">
                <div class="ellipsis">{{ item.concept }}</div>
                <div class="muted small">{{ item.date | shortDate }}</div>
              </div>
              <span class="amount">{{ item.amountCents | money }}</span>
              <button
                type="button"
                class="icon-btn"
                (click)="store.removeLeisure(item.id)"
                [attr.aria-label]="'Eliminar ' + item.concept"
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
        <p class="empty">Aún no has apuntado gastos de ocio este mes.</p>
      }
    </section>
  `,
  styles: `
    .quick-add {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 8px;
    }
    .quick-add .input {
      flex: 1 1 100%;
    }
    @media (min-width: 560px) {
      .quick-add .input {
        flex: 2 1 160px;
      }
    }
    .quick-add .amount-input {
      flex: 1 1 90px;
    }
  `,
})
export class LeisureSection {
  protected readonly store = inject(FinanceStore);

  private readonly model = signal<LeisureDraft>({ ...EMPTY });
  protected readonly leisureForm = form(this.model, (path) => {
    required(path.concept);
    validate(path.amount, ({ value }) => {
      const cents = parseEuroInput(value());
      return cents && cents > 0 ? null : { kind: 'amount', message: 'Importe no válido' };
    });
  });

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.leisureForm, async () => {
      const { concept, amount } = this.model();
      this.store.addLeisure(concept, parseEuroInput(amount) ?? 0);
      this.model.set({ ...EMPTY });
      this.leisureForm().reset();
      return undefined;
    });
  }
}
