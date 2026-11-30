import { Component, inject, signal } from '@angular/core';
import { REMINDER_OFFSETS, ReminderOffset } from '../../core/models/finance.models';
import { NotificationService } from '../../core/services/notification.service';
import { FinanceStore, NewFixedExpense } from '../../core/state/finance.store';
import { parseIsoDate } from '../../core/utils/date.utils';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { reminderLabel, scheduleLabel } from '../../shared/ui/labels';
import { FixedExpenseForm } from './fixed-expense-form';
import { SavingsEditor } from './savings-editor';

/** "Plan": la plantilla que se repite cada mes (gastos fijos, ahorro y avisos). */
@Component({
  selector: 'app-plan',
  imports: [MoneyPipe, FixedExpenseForm, SavingsEditor],
  templateUrl: './plan.html',
  styleUrl: './plan.css',
})
export class Plan {
  protected readonly store = inject(FinanceStore);
  protected readonly notifications = inject(NotificationService);

  /** `'new'` = creando, id = editando ese gasto, `null` = formulario cerrado. */
  protected readonly editing = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);

  protected readonly scheduleLabel = scheduleLabel;
  protected readonly reminderOptions = REMINDER_OFFSETS.map((d) => ({
    value: d,
    label: reminderLabel(d),
  }));
  protected readonly currentMonth = () => parseIsoDate(this.store.today()).month;

  protected onSaved(id: string | null, expense: NewFixedExpense): void {
    if (id) this.store.updateFixedExpense(id, expense);
    else this.store.addFixedExpense(expense);
    this.editing.set(null);
  }

  protected remove(id: string): void {
    this.store.removeFixedExpense(id);
    this.confirmDelete.set(null);
  }

  protected setDefaultReminder(value: string): void {
    this.store.updateSettings({ defaultReminderDays: Number(value) as ReminderOffset });
  }
}
