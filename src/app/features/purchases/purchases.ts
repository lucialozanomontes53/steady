import { Component, computed, inject, signal } from '@angular/core';
import { PlannedPurchase } from '../../core/models/finance.models';
import { FinanceStore, NewPurchase } from '../../core/state/finance.store';
import { urlLabel } from '../../core/utils/url';
import { ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { ListsTabs } from '../../shared/ui/lists-tabs';
import { PRIORITY_LABELS, itemsLabel } from '../../shared/ui/labels';
import { PurchaseForm } from './purchase-form';

/** "Compras": lo que quiero comprar más adelante, con precio y enlace. */
@Component({
  selector: 'app-purchases',
  imports: [MoneyPipe, ShortDatePipe, PurchaseForm, ListsTabs],
  templateUrl: './purchases.html',
  styleUrl: './purchases.css',
})
export class Purchases {
  protected readonly store = inject(FinanceStore);

  /** `'new'` = añadiendo, id = editando esa compra, `null` = formulario cerrado. */
  protected readonly editing = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  /** Compra que se está marcando como comprada (pregunta si restarla del ocio). */
  protected readonly buying = signal<string | null>(null);
  protected readonly showDone = signal(false);

  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly itemsLabel = itemsLabel;
  protected readonly urlLabel = urlLabel;

  /** Ocio que queda este mes (puede ser negativo). */
  protected readonly leisureLeft = computed(() => this.store.leisureRemainingCents());

  /** Cabe en lo que queda de ocio este mes. */
  protected fits(p: PlannedPurchase): boolean {
    return this.leisureLeft() > 0 && p.priceCents <= this.leisureLeft();
  }

  protected onSaved(id: string | null, purchase: NewPurchase): void {
    if (id) this.store.updatePurchase(id, purchase);
    else this.store.addPurchase(purchase);
    this.editing.set(null);
  }

  protected edit(id: string): void {
    this.buying.set(null);
    this.confirmDelete.set(null);
    this.editing.set(id);
  }

  protected startBuy(id: string): void {
    this.confirmDelete.set(null);
    this.buying.set(id);
  }

  protected buy(id: string, addToLeisure: boolean): void {
    this.store.markPurchased(id, addToLeisure);
    this.buying.set(null);
  }

  protected remove(id: string): void {
    this.store.removePurchase(id);
    this.confirmDelete.set(null);
  }
}
