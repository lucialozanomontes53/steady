import { Injectable, effect, inject, signal } from '@angular/core';
import { FinanceStore } from '../state/finance.store';
import { formatCents } from '../utils/money';

const NOTIFIED_KEY = 'steady.notified';

/**
 * Notificaciones nativas del navegador para los recordatorios.
 *
 * - Solo con permiso explícito (se pide al activar el interruptor en Plan).
 * - Avisa una vez por cargo y día mientras la app está abierta. Avisar con la app
 *   cerrada exigiría un service worker con push y un servidor: queda para la fase 2.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly store = inject(FinanceStore);

  readonly supported = typeof window !== 'undefined' && 'Notification' in window;
  readonly permission = signal<NotificationPermission>(
    this.supported ? Notification.permission : 'denied',
  );

  constructor() {
    effect(() => {
      const enabled = this.store.settings().notificationsEnabled;
      const reminders = this.store.reminders();
      const today = this.store.today();
      if (!enabled || this.permission() !== 'granted') return;

      const notified = readNotified(today);
      for (const r of reminders) {
        const key = `${r.expense.id}@${r.date}`;
        if (notified.has(key)) continue;
        new Notification(`${r.expense.name} · ${r.countdown}`, {
          body: `${formatCents(r.expense.amountCents)} el ${r.date.split('-').reverse().join('/')}`,
          tag: key,
        });
        notified.add(key);
      }
      writeNotified(today, notified);
    });
  }

  /** Pide permiso y activa/desactiva las notificaciones. */
  async setEnabled(enabled: boolean): Promise<void> {
    if (enabled && this.supported && Notification.permission === 'default') {
      this.permission.set(await Notification.requestPermission());
    }
    this.store.updateSettings({ notificationsEnabled: enabled && this.permission() === 'granted' });
  }
}

/** Claves ya notificadas hoy (se descartan las de días anteriores). */
function readNotified(today: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '{}') as {
      day?: string;
      keys?: string[];
    };
    return new Set(raw.day === today ? (raw.keys ?? []) : []);
  } catch {
    return new Set();
  }
}

function writeNotified(today: string, keys: Set<string>): void {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ day: today, keys: [...keys] }));
  } catch {
    /* almacenamiento no disponible */
  }
}
