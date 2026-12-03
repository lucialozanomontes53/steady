import { Component, computed, inject, output, signal } from '@angular/core';
import { FinanceStore } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { nextPeriod } from '../../core/utils/date.utils';
import { MonthLabelPipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

type LeftoverChoice = 'save' | 'keep';

/**
 * Cierre del mes en línea (sin popups). Si sobró dinero del ocio pregunta qué hacer con
 * él: pasarlo a la cuenta de ahorros (todo o una parte) o dejarlo en la cuenta, que no
 * cambia nada. Lo apartado del mes también puede sumarse a ahorros (se recuerda).
 */
@Component({
  selector: 'app-close-month',
  imports: [MoneyPipe, MonthLabelPipe],
  template: `
    <section class="card close" aria-labelledby="close-title">
      <h2 id="close-title" class="section-title">Cerrar {{ store.period() | monthLabel }}</h2>

      @if (leftover() > 0) {
        <div class="leftover">
          <p class="question">
            Te han sobrado <strong class="amount">{{ leftover() | money }}</strong>. ¿Qué hacemos
            con ellos?
          </p>
          <div class="segmented choice" role="group" aria-label="Qué hacer con lo que sobró">
            <button
              type="button"
              [attr.aria-pressed]="choice() === 'save'"
              (click)="choose('save')"
            >
              Pasar a ahorros
            </button>
            <button
              type="button"
              [attr.aria-pressed]="choice() === 'keep'"
              (click)="choose('keep')"
            >
              Dejarlo en la cuenta
            </button>
          </div>

          @switch (choice()) {
            @case ('save') {
              <label class="part">
                <span class="muted small grow">Cuánto pasar</span>
                <input
                  #amountInput
                  class="input amount"
                  [class.invalid]="amountInvalid()"
                  inputmode="decimal"
                  autocomplete="off"
                  aria-label="Cuánto pasar a ahorros, en euros"
                  [value]="amount()"
                  (input)="amount.set(amountInput.value)"
                />
                <span class="muted">€</span>
              </label>
            }
            @case ('keep') {
              <p class="muted small hint">
                Se queda en tu cuenta: los gastos de
                {{ nextLabel() | monthLabel }} empiezan de cero igualmente.
              </p>
            }
          }
        </div>
      } @else if (store.leisureRemainingCents() < 0) {
        <p class="muted small">
          Este mes te has pasado {{ -store.leisureRemainingCents() | money }} del ocio, así que no
          sobra nada para ahorrar.
        </p>
      }

      @if (store.savingsCents() > 0) {
        <label class="row-switch">
          <span class="grow">
            Sumar lo apartado a ahorros
            <span class="muted small block"
              >{{ store.savingsCents() | money }} de tu plan de ahorro</span
            >
          </span>
          <input
            type="checkbox"
            class="switch"
            [checked]="setAside()"
            (change)="setAside.set(!setAside())"
          />
        </label>
      }

      @if (toSavings() > 0) {
        <p class="result small">
          Tus ahorros pasan a
          <strong class="amount">{{ store.savingsBalanceCents() + toSavings() | money }}</strong>
          <span class="muted"> (+{{ toSavings() | money }})</span>
        </p>
      }

      <p class="muted small">
        Se guarda {{ store.period() | monthLabel }} en el historial
        @if (unpaid(); as n) {
          ({{ n === 1 ? '1 cargo sin marcar' : n + ' cargos sin marcar' }})
        }
        y empieza {{ nextLabel() | monthLabel }}.
      </p>

      <div class="actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Cancelar</button>
        <button type="button" class="btn btn-primary" [disabled]="!canClose()" (click)="close()">
          {{ canClose() ? 'Cerrar mes' : 'Elige una opción' }}
        </button>
      </div>
    </section>
  `,
  styles: `
    .close {
      display: grid;
      gap: 14px;
    }
    .close h2 {
      margin: 0;
    }
    .leftover {
      display: grid;
      gap: 10px;
    }
    .question {
      margin: 0;
    }
    .choice {
      display: flex;
    }
    .choice button {
      flex: 1 1 0;
      padding: 0 8px;
    }
    .part {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .part .input {
      width: 9rem;
      text-align: right;
    }
    .hint {
      margin: 0;
    }
    .row-switch {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      cursor: pointer;
    }
    .block {
      display: block;
    }
    .result {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background: var(--accent-soft);
    }
    .result strong {
      color: var(--accent);
    }
    .close > p.muted {
      margin: 0;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class CloseMonth {
  protected readonly store = inject(FinanceStore);
  readonly closed = output<void>();
  readonly cancelled = output<void>();

  protected readonly leftover = this.store.leftoverCents;
  protected readonly choice = signal<LeftoverChoice | null>(null);
  protected readonly amount = signal(centsToInput(this.leftover()));
  protected readonly setAside = signal(this.store.settings().setAsideToSavings);

  protected readonly unpaid = computed(
    () => this.store.monthCharges().length - this.store.paidChargesCount(),
  );

  /** Mes que empieza al cerrar (el de hoy, o el siguiente si se cierra antes de tiempo). */
  protected readonly nextLabel = computed(() => {
    const today = this.store.todayPeriod();
    const current = this.store.period();
    return today > current ? today : nextPeriod(current);
  });

  private readonly leftoverToSave = computed(() => {
    if (this.choice() !== 'save') return 0;
    const cents = parseEuroInput(this.amount());
    return cents && cents > 0 ? Math.min(cents, this.leftover()) : 0;
  });

  protected readonly amountInvalid = computed(() => {
    const cents = parseEuroInput(this.amount());
    return !cents || cents <= 0 || cents > this.leftover();
  });

  protected readonly toSavings = computed(
    () =>
      this.leftoverToSave() +
      (this.setAside() && this.store.savingsCents() > 0 ? this.store.savingsCents() : 0),
  );

  protected readonly canClose = computed(() => {
    if (this.leftover() <= 0) return true;
    if (this.choice() === 'keep') return true;
    return this.choice() === 'save' && !this.amountInvalid();
  });

  protected choose(choice: LeftoverChoice): void {
    this.choice.set(choice);
    if (choice === 'save') this.amount.set(centsToInput(this.leftover()));
  }

  protected close(): void {
    if (!this.canClose()) return;
    this.store.startNewMonth({
      leftoverToSavingsCents: this.leftoverToSave(),
      setAsideToSavings: this.store.savingsCents() > 0 ? this.setAside() : undefined,
    });
    this.closed.emit();
  }
}
