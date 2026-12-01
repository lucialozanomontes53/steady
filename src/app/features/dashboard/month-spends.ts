import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { SPEND_CATEGORIES, SpendCategory } from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import { parseEuroInput } from '../../core/utils/money';
import { ShortDatePipe, DmyPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../shared/ui/labels';

interface SpendDraft {
  concept: string;
  amount: string;
  category: SpendCategory;
  date: string;
}

/**
 * Gastos puntuales del mes: lo que no es un gasto fijo (una cena, un regalo, la farmacia).
 * Se restan de lo que queda tras fijos y ahorro, y se guardan en el historial al cerrar el mes.
 */
@Component({
  selector: 'app-month-spends',
  imports: [DmyPipe, FormField, MoneyPipe, ShortDatePipe],
  template: `
    <section class="card" aria-labelledby="spends-title">
      <div class="section-head">
        <h2 id="spends-title" class="section-title">Gastos del mes</h2>
        <span class="muted small amount">Gastado {{ store.leisureSpentCents() | money }}</span>
      </div>

      @if (store.spentByCategory().length > 1) {
        <ul class="breakdown" aria-label="Gastado por categoría">
          @for (c of store.spentByCategory(); track c.category) {
            <li [class]="'c-' + colors[c.category]">
              <span class="dot" aria-hidden="true"></span>{{ labels[c.category] }}
              <span class="amount">{{ c.cents | money }}</span>
            </li>
          }
        </ul>
      }

      <form class="quick-add" (submit)="add($event)">
        <input
          class="input concept"
          placeholder="Concepto (cena, farmacia…)"
          aria-label="Concepto"
          [formField]="spendForm.concept"
        />
        <input
          class="input"
          placeholder="0,00 €"
          inputmode="decimal"
          aria-label="Importe en euros"
          [class.invalid]="spendForm.amount().touched() && spendForm.amount().invalid()"
          [formField]="spendForm.amount"
        />
        <select class="select" aria-label="Categoría" [formField]="spendForm.category">
          @for (c of categories; track c) {
            <option [value]="c">{{ labels[c] }}</option>
          }
        </select>
        <span class="input date-field" [class.invalid]="spendForm.date().invalid()">
          @if (spendForm.date().value(); as d) {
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
            [formField]="spendForm.date"
          />
        </span>
        <button type="submit" class="btn btn-primary">Añadir</button>
      </form>

      @if (store.leisure().length) {
        <ul class="list">
          @for (item of store.leisure(); track item.id) {
            <li>
              <div class="grow">
                <div class="ellipsis">{{ item.concept }}</div>
                <div class="muted small meta">
                  <span [class]="'cat c-' + colors[item.category]">{{
                    labels[item.category]
                  }}</span>
                  {{ item.date | shortDate }}
                </div>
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
        <p class="empty">Apunta aquí lo que gastes fuera de los gastos fijos.</p>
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
    .quick-add .concept {
      grid-column: 1 / -1;
    }
    @media (min-width: 640px) {
      .quick-add {
        grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)) minmax(max-content, 1fr) auto;
      }
      .quick-add .concept {
        grid-column: auto;
      }
    }
    .breakdown {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 14px;
      margin: -4px 0 14px;
      padding: 0;
      list-style: none;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .breakdown li {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .breakdown .amount {
      color: var(--text);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--c);
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 6px;
    }
  `,
})
export class MonthSpends {
  protected readonly store = inject(FinanceStore);
  protected readonly categories = SPEND_CATEGORIES;
  protected readonly labels = CATEGORY_LABELS;
  protected readonly colors = CATEGORY_COLORS;

  private readonly model = signal<SpendDraft>(this.emptyDraft('leisure'));

  /** Si cambia el mes abierto (p. ej. al elegir el día de cobro), la fecha vuelve a hoy. */
  private readonly keepDateInPeriod = effect(() => {
    const { first, last } = this.store.periodBounds();
    const today = this.store.today();
    const date = today < first ? first : today > last ? last : today;
    untracked(() => this.model.update((m) => ({ ...m, date })));
  });
  protected readonly spendForm = form(this.model, (path) => {
    required(path.concept);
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

  /** Hoy, salvo que el mes abierto ya no sea el actual (entonces su último día). */
  private emptyDraft(category: SpendCategory): SpendDraft {
    const { first, last } = this.store.periodBounds();
    const today = this.store.today();
    const date = today < first ? first : today > last ? last : today;
    return { concept: '', amount: '', category, date };
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.spendForm, async () => {
      const { concept, amount, category, date } = this.model();
      this.store.addLeisure(concept, parseEuroInput(amount) ?? 0, date, category);
      // Se recuerda la categoría: suele apuntarse varias seguidas del mismo tipo.
      this.model.set(this.emptyDraft(category));
      this.spendForm().reset();
      return undefined;
    });
  }
}
