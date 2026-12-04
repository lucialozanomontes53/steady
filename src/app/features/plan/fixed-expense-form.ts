import { Component, effect, input, linkedSignal, output, signal } from '@angular/core';
import { FormField, form, max, min, required, submit, validate } from '@angular/forms/signals';
import {
  DEFAULT_EXPENSE_COLOR,
  EXPENSE_COLORS,
  ExpenseColor,
  FixedExpense,
  Periodicity,
  REMINDER_OFFSETS,
  ReminderOffset,
} from '../../core/models/finance.models';
import { NewFixedExpense } from '../../core/state/finance.store';
import { monthName } from '../../core/utils/date.utils';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { COLOR_LABELS, PERIODICITY_LABEL, reminderLabel } from '../../shared/ui/labels';

interface ExpenseDraft {
  name: string;
  amount: string;
  chargeDay: number;
  periodicity: Periodicity;
  anchorMonth: string;
  reminder: string;
  color: ExpenseColor;
}

/** Formulario de alta/edición de un gasto fijo (Signal Forms). */
@Component({
  selector: 'app-fixed-expense-form',
  imports: [FormField],
  templateUrl: './fixed-expense-form.html',
  styles: `
    .active-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      cursor: pointer;
    }
    .block {
      display: block;
    }
    .colors {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
      padding: 0;
      border: 0;
    }

    .colors legend {
      padding: 0;
      margin-bottom: 6px;
    }

    .swatch {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      padding: 0;
      border: 2px solid transparent;
      border-radius: 999px;
      background: var(--surface);
      cursor: pointer;
    }

    .swatch span {
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: var(--c);
    }

    .swatch[aria-checked='true'] {
      border-color: var(--c);
    }

    .swatch:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
  `,
})
export class FixedExpenseForm {
  /** Gasto a editar; `null` para crear uno nuevo. */
  readonly expense = input<FixedExpense | null>(null);
  /** Mes que se propone como referencia para trimestrales/anuales. */
  readonly defaultMonth = input(1);
  readonly saved = output<NewFixedExpense>();
  readonly cancelled = output<void>();
  /** Pausar un gasto (deja de contar) se hace aquí, no con un interruptor en cada fila. */
  protected readonly active = linkedSignal(() => this.expense()?.active ?? true);

  protected readonly colors = EXPENSE_COLORS;
  protected readonly colorLabels = COLOR_LABELS;
  protected readonly periodicities = Object.entries(PERIODICITY_LABEL) as [Periodicity, string][];
  protected readonly months = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: monthName(i + 1),
  }));
  protected readonly reminders = REMINDER_OFFSETS.map((d) => ({
    value: String(d),
    label: reminderLabel(d),
  }));

  private readonly model = signal<ExpenseDraft>(this.toDraft(null));

  protected readonly expenseForm = form(this.model, (path) => {
    required(path.name, { message: 'Ponle un nombre' });
    required(path.chargeDay);
    min(path.chargeDay, 1);
    max(path.chargeDay, 31);
    validate(path.amount, ({ value }) => {
      const cents = parseEuroInput(value());
      return cents && cents > 0 ? null : { kind: 'amount', message: 'Importe no válido' };
    });
  });

  constructor() {
    // Carga el gasto en el formulario cuando cambia la entrada.
    effect(() => this.model.set(this.toDraft(this.expense())));
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.expenseForm, async () => {
      const d = this.model();
      this.saved.emit({
        name: d.name.trim(),
        amountCents: parseEuroInput(d.amount) ?? 0,
        chargeDay: Math.round(d.chargeDay),
        periodicity: d.periodicity,
        anchorMonth: Number(d.anchorMonth),
        active: this.active(),
        reminderDays: d.reminder === 'default' ? null : (Number(d.reminder) as ReminderOffset),
        color: d.color,
      });
      return undefined;
    });
  }

  private toDraft(e: FixedExpense | null): ExpenseDraft {
    return {
      name: e?.name ?? '',
      amount: e ? centsToInput(e.amountCents) : '',
      chargeDay: e?.chargeDay ?? 1,
      periodicity: e?.periodicity ?? 'monthly',
      anchorMonth: String(e?.anchorMonth ?? this.defaultMonth()),
      reminder: e?.reminderDays == null ? 'default' : String(e.reminderDays),
      color: e?.color ?? DEFAULT_EXPENSE_COLOR,
    };
  }
}
