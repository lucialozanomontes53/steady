import { Component, effect, input, output, signal } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { PlannedPurchase, PurchasePriority } from '../../core/models/finance.models';
import { NewPurchase } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { normalizeUrl } from '../../core/utils/url';
import { PRIORITY_LABELS } from '../../shared/ui/labels';

interface PurchaseDraft {
  name: string;
  price: string;
  url: string;
  priority: PurchasePriority;
  note: string;
}

/** Alta / edición de una futura compra (Signal Forms). */
@Component({
  selector: 'app-purchase-form',
  imports: [FormField],
  template: `
    <form (submit)="onSubmit($event)">
      <div class="form-grid">
        <label class="field wide">
          Qué quieres comprar
          <input
            class="input"
            placeholder="Zapatillas, auriculares…"
            autocomplete="off"
            [class.invalid]="draftForm.name().touched() && draftForm.name().invalid()"
            [formField]="draftForm.name"
          />
        </label>
        <label class="field">
          Precio (€)
          <input
            class="input"
            inputmode="decimal"
            placeholder="0,00"
            autocomplete="off"
            [class.invalid]="draftForm.price().touched() && draftForm.price().invalid()"
            [formField]="draftForm.price"
          />
        </label>
        <label class="field">
          Prioridad
          <select class="select" [formField]="draftForm.priority">
            @for (p of priorities; track p) {
              <option [value]="p">{{ priorityLabels[p] }}</option>
            }
          </select>
        </label>
        <label class="field wide">
          <span>Enlace <span class="optional">(opcional)</span></span>
          <input
            class="input"
            type="url"
            inputmode="url"
            placeholder="https://…"
            autocomplete="off"
            [class.invalid]="draftForm.url().touched() && draftForm.url().invalid()"
            [formField]="draftForm.url"
          />
        </label>
        <label class="field wide">
          <span>Nota <span class="optional">(opcional)</span></span>
          <input
            class="input"
            placeholder="Talla, color, esperar a rebajas…"
            autocomplete="off"
            [formField]="draftForm.note"
          />
        </label>
      </div>
      @if (draftForm.url().touched() && draftForm.url().invalid()) {
        <p class="small negative hint">Ese enlace no parece una dirección web.</p>
      }
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Cancelar</button>
        <button type="submit" class="btn btn-primary">
          {{ purchase() ? 'Guardar' : 'Añadir' }}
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
    .wide {
      grid-column: 1 / -1;
    }
  `,
})
export class PurchaseForm {
  /** Compra a editar; `null` para añadir una nueva. */
  readonly purchase = input<PlannedPurchase | null>(null);
  readonly saved = output<NewPurchase>();
  readonly cancelled = output<void>();

  protected readonly priorities: PurchasePriority[] = ['high', 'normal', 'low'];
  protected readonly priorityLabels = PRIORITY_LABELS;

  private readonly model = signal<PurchaseDraft>({
    name: '',
    price: '',
    url: '',
    priority: 'normal',
    note: '',
  });

  protected readonly draftForm = form(this.model, (path) => {
    required(path.name, { message: '¿Qué quieres comprar?' });
    validate(path.price, ({ value }) => {
      const cents = parseEuroInput(value());
      return cents && cents > 0 ? null : { kind: 'amount', message: 'Precio no válido' };
    });
    validate(path.url, ({ value }) =>
      !value().trim() || normalizeUrl(value())
        ? null
        : { kind: 'url', message: 'Enlace no válido' },
    );
  });

  constructor() {
    effect(() => {
      const p = this.purchase();
      this.model.set({
        name: p?.name ?? '',
        price: p ? centsToInput(p.priceCents) : '',
        url: p?.url ?? '',
        priority: p?.priority ?? 'normal',
        note: p?.note ?? '',
      });
    });
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.draftForm, async () => {
      const d = this.model();
      this.saved.emit({
        name: d.name.trim(),
        priceCents: parseEuroInput(d.price) ?? 0,
        url: normalizeUrl(d.url),
        priority: d.priority,
        note: d.note.trim(),
      });
      return undefined;
    });
  }
}
