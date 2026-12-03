import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { SavingsMovement } from '../../core/models/finance.models';
import { FinanceStore } from '../../core/state/finance.store';
import { monthName, parseMonthKey } from '../../core/utils/date.utils';
import { parseEuroInput } from '../../core/utils/money';
import { DmyPipe, ShortDatePipe } from '../../shared/pipes/dates.pipe';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { SwipeRow } from '../../shared/ui/swipe-row';

type Direction = 'in' | 'out';

interface MovementDraft {
  amount: string;
  note: string;
  date: string;
}

/**
 * Cuenta de ahorros: cuánto hay ahorrado y de dónde viene. Se llena sola al cerrar cada
 * mes (lo apartado y lo que sobró, si se elige) y a mano (saldo inicial, meter o sacar).
 * Borrar un movimiento (deslizando) lo deshace.
 */
@Component({
  selector: 'app-savings',
  imports: [DmyPipe, FormField, MoneyPipe, RouterLink, ShortDatePipe, SwipeRow],
  templateUrl: './savings.html',
  styleUrl: './savings.css',
})
export class Savings {
  protected readonly store = inject(FinanceStore);

  /** Formulario abierto: meter o sacar dinero (cerrado por defecto). */
  protected readonly direction = signal<Direction | null>(null);

  private readonly model = signal<MovementDraft>(this.emptyDraft());
  protected readonly movementForm = form(this.model, (path) => {
    validate(path.amount, ({ value }) => {
      const cents = parseEuroInput(value());
      if (!cents || cents <= 0) return { kind: 'amount', message: 'Importe no válido' };
      return this.direction() === 'out' && cents > this.store.savingsBalanceCents()
        ? { kind: 'amount', message: 'No hay tanto ahorrado' }
        : null;
    });
    validate(path.date, ({ value }) =>
      value() && value() <= this.store.today()
        ? null
        : { kind: 'date', message: 'Fecha no válida' },
    );
  });

  protected readonly empty = computed(() => this.store.savingsMovements().length === 0);

  /** Sin movimientos, el primero es el saldo que ya hay en la cuenta. */
  protected readonly notePlaceholder = computed(() =>
    this.empty()
      ? 'Saldo inicial'
      : this.direction() === 'out'
        ? 'Para qué (viaje, imprevisto…)'
        : 'Concepto (un extra, la paga…)',
  );

  protected open(direction: Direction): void {
    this.direction.set(this.direction() === direction ? null : direction);
    this.model.set(this.emptyDraft());
    this.movementForm().reset();
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.movementForm, async () => {
      const { amount, note, date } = this.model();
      const cents = parseEuroInput(amount) ?? 0;
      const fallback = this.empty() ? 'Saldo inicial' : '';
      this.store.addSavingsMovement(
        this.direction() === 'out' ? -cents : cents,
        note.trim() || fallback,
        date,
      );
      this.direction.set(null);
      this.model.set(this.emptyDraft());
      this.movementForm().reset();
      return undefined;
    });
  }

  /** Texto de cada movimiento: los automáticos dicen de qué mes vienen. */
  protected label(m: SavingsMovement): string {
    const month = m.period ? monthName(parseMonthKey(m.period).month).toLocaleLowerCase('es') : '';
    switch (m.kind) {
      case 'leftover':
        return `Sobrante de ${month}`;
      case 'setAside':
        return `Apartado de ${month}`;
      default:
        return m.note || (m.amountCents < 0 ? 'Retirada' : 'Ingreso');
    }
  }

  private emptyDraft(): MovementDraft {
    return { amount: '', note: '', date: this.store.today() };
  }
}
