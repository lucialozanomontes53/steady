import { Component, computed, inject, linkedSignal } from '@angular/core';
import { SavingsMode } from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

/**
 * Ahorro en % o en €. Se elige el modo con un selector claro y se muestra siempre
 * la equivalencia en el otro modo (cálculo bidireccional sin ambigüedad).
 */
@Component({
  selector: 'app-savings-editor',
  imports: [MoneyPipe],
  template: `
    <section class="card" aria-labelledby="savings-title">
      <div class="section-head">
        <h2 id="savings-title" class="section-title">Ahorro mensual</h2>
        <div class="segmented" role="group" aria-label="Tipo de ahorro">
          <button
            type="button"
            [attr.aria-pressed]="rule().mode === 'percent'"
            (click)="setMode('percent')"
          >
            %
          </button>
          <button
            type="button"
            [attr.aria-pressed]="rule().mode === 'amount'"
            (click)="setMode('amount')"
          >
            €
          </button>
        </div>
      </div>

      <div class="row">
        <input
          #box
          class="input"
          inputmode="decimal"
          autocomplete="off"
          [attr.aria-label]="
            rule().mode === 'percent' ? 'Porcentaje del sueldo' : 'Importe en euros'
          "
          [class.invalid]="invalid()"
          [value]="draft()"
          (input)="onInput(box.value)"
        />
        <span class="unit">{{ rule().mode === 'percent' ? '%' : '€' }}</span>
      </div>

      <p class="muted small hint">
        @if (rule().mode === 'percent') {
          Son {{ store.savingsCents() | money }} al mes.
        } @else {
          Es el {{ store.savingsPercent().toFixed(1).replace('.', ',') }} % de tu sueldo.
        }
      </p>
    </section>
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      max-width: 220px;
    }
    .unit {
      color: var(--muted);
      font-weight: 600;
    }
    .hint {
      margin-top: 8px;
    }
  `,
})
export class SavingsEditor {
  protected readonly store = inject(FinanceStore);
  protected readonly rule = this.store.savings;

  /** Texto del input; se reinicia al cambiar de modo. */
  protected readonly draft = linkedSignal(() => {
    const rule = this.rule();
    return rule.mode === 'percent'
      ? String(rule.percent).replace('.', ',')
      : centsToInput(rule.amountCents);
  });

  protected readonly invalid = computed(() => this.parse(this.draft()) === null);

  protected setMode(mode: SavingsMode): void {
    if (mode === this.rule().mode) return;
    // Al cambiar de modo, el nuevo valor parte de la equivalencia actual.
    if (mode === 'amount') this.store.setSavings({ mode, amountCents: this.store.savingsCents() });
    else
      this.store.setSavings({ mode, percent: Math.round(this.store.savingsPercent() * 10) / 10 });
  }

  protected onInput(text: string): void {
    this.draft.set(text);
    const value = this.parse(text);
    if (value === null) return;
    if (this.rule().mode === 'percent') this.store.setSavings({ percent: value });
    else this.store.setSavings({ amountCents: value });
  }

  /** % → número 0-100; € → céntimos. */
  private parse(text: string): number | null {
    if (this.rule().mode === 'amount') return text.trim() === '' ? 0 : parseEuroInput(text);
    const n = Number(text.replace(',', '.'));
    return text.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  }
}
