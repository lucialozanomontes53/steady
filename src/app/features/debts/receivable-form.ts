import { DmyPipe } from '../../shared/pipes/dates.pipe';
import { Component, effect, input, output, signal } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { Receivable } from '../../core/models/finance.models';
import { NewReceivable } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';

interface ReceivableDraft {
  person: string;
  concept: string;
  amount: string;
  date: string;
  dueDate: string;
}

/** Alta / edición de dinero que me deben (Signal Forms). */
@Component({
  selector: 'app-receivable-form',
  imports: [DmyPipe, FormField],
  template: `
    <form (submit)="onSubmit($event)">
      <div class="form-grid">
        <label class="field">
          Quién
          <input
            class="input"
            placeholder="Nombre"
            autocomplete="off"
            list="known-debtors"
            [class.invalid]="draftForm.person().touched() && draftForm.person().invalid()"
            [formField]="draftForm.person"
          />
          <datalist id="known-debtors">
            @for (name of knownPeople(); track name) {
              <option [value]="name"></option>
            }
          </datalist>
        </label>
        <label class="field">
          Concepto
          <input class="input" placeholder="Cena, entradas…" [formField]="draftForm.concept" />
        </label>
        <label class="field">
          Importe (€)
          <input
            class="input"
            inputmode="decimal"
            placeholder="0,00"
            [class.invalid]="draftForm.amount().touched() && draftForm.amount().invalid()"
            [formField]="draftForm.amount"
          />
        </label>
        <label class="field">
          Prestado el
          <span class="input date-field">
            @if (draftForm.date().value(); as d) {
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
            <input type="date" aria-label="Prestado el" [formField]="draftForm.date" />
          </span>
        </label>
        <label class="field">
          Te lo devuelve el <span class="optional">(opcional)</span>
          <span class="input date-field" [class.invalid]="draftForm.dueDate().invalid()">
            @if (draftForm.dueDate().value(); as d) {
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
            <input type="date" aria-label="Te lo devuelve el" [formField]="draftForm.dueDate" />
          </span>
        </label>
      </div>
      @if (draftForm.dueDate().invalid()) {
        <p class="small negative hint">El día de devolución no puede ser anterior al del préstamo.</p>
      }
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Cancelar</button>
        <button type="submit" class="btn btn-primary">
          {{ receivable() ? 'Guardar' : 'Apuntar' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .optional {
      opacity: 0.7;
    }
    .hint {
      margin-top: 8px;
    }
  `,
})
export class ReceivableForm {
  /** Deuda a editar; `null` para apuntar una nueva. */
  readonly receivable = input<Receivable | null>(null);
  readonly today = input.required<string>();
  readonly knownPeople = input<string[]>([]);
  readonly saved = output<NewReceivable>();
  readonly cancelled = output<void>();

  private readonly model = signal<ReceivableDraft>({
    person: '',
    concept: '',
    amount: '',
    date: '',
    dueDate: '',
  });

  protected readonly draftForm = form(this.model, (path) => {
    required(path.person, { message: '¿Quién te lo debe?' });
    required(path.date);
    validate(path.amount, ({ value }) => {
      const cents = parseEuroInput(value());
      return cents && cents > 0 ? null : { kind: 'amount', message: 'Importe no válido' };
    });
    validate(path.dueDate, ({ value, valueOf }) => {
      const due = value();
      return due && due < valueOf(path.date)
        ? { kind: 'due', message: 'Antes de la fecha del préstamo' }
        : null;
    });
  });

  constructor() {
    effect(() => {
      const r = this.receivable();
      this.model.set({
        person: r?.person ?? '',
        concept: r?.concept ?? '',
        amount: r ? centsToInput(r.amountCents) : '',
        date: r?.date ?? this.today(),
        dueDate: r?.dueDate ?? '',
      });
    });
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.draftForm, async () => {
      const d = this.model();
      this.saved.emit({
        person: d.person.trim(),
        concept: d.concept.trim(),
        amountCents: parseEuroInput(d.amount) ?? 0,
        date: d.date,
        dueDate: d.dueDate || null,
      });
      return undefined;
    });
  }
}
