import { Component, computed, inject, signal } from '@angular/core';
import { ReceivableView } from '../../core/models/finance.models';
import { FinanceStore, NewReceivable } from '../../core/state/finance.store';
import { centsToInput, parseEuroInput } from '../../core/utils/money';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { ListsTabs } from '../../shared/ui/lists-tabs';
import { dueLabel, peopleLabel } from '../../shared/ui/labels';
import { ReceivableForm } from './receivable-form';

/** "Me deben": dinero prestado o adelantado a otras personas y lo que ya han devuelto. */
@Component({
  selector: 'app-debts',
  imports: [MoneyPipe, ShortDatePipe, ReceivableForm, ListsTabs],
  templateUrl: './debts.html',
  styleUrl: './debts.css',
})
export class Debts {
  protected readonly store = inject(FinanceStore);

  /** `'new'` = apuntando, id = editando esa deuda, `null` = formulario cerrado. */
  protected readonly editing = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  /** Deuda en la que se está apuntando un cobro. */
  protected readonly collecting = signal<string | null>(null);
  protected readonly collectDraft = signal('');
  protected readonly showSettled = signal(false);

  protected readonly dueLabel = dueLabel;
  protected readonly peopleLabel = peopleLabel;

  private readonly collectingView = computed(() =>
    this.store.receivablesPending().find((r) => r.id === this.collecting()),
  );
  protected readonly collectCents = computed(() => parseEuroInput(this.collectDraft()));
  protected readonly collectInvalid = computed(() => {
    const cents = this.collectCents();
    const view = this.collectingView();
    return !cents || cents <= 0 || !view || cents > view.pendingCents;
  });

  protected startCollect(r: ReceivableView): void {
    this.confirmDelete.set(null);
    this.collecting.set(r.id);
    this.collectDraft.set(centsToInput(r.pendingCents));
  }

  protected collect(id: string): void {
    if (this.collectInvalid()) return;
    this.store.collectReceivable(id, this.collectCents() ?? undefined);
    this.collecting.set(null);
  }

  protected onSaved(id: string | null, receivable: NewReceivable): void {
    if (id) this.store.updateReceivable(id, receivable);
    else this.store.addReceivable(receivable);
    this.editing.set(null);
  }

  protected edit(id: string): void {
    this.collecting.set(null);
    this.confirmDelete.set(null);
    this.editing.set(id);
  }

  protected remove(id: string): void {
    this.store.removeReceivable(id);
    this.confirmDelete.set(null);
  }
}
