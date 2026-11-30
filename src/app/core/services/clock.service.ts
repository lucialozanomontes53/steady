import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { IsoDate } from '../models/finance.models';
import { toIsoDate } from '../utils/date.utils';

/**
 * Fecha de hoy como signal. Se actualiza sola a medianoche y al volver a la
 * pestaña (los móviles congelan los timers en segundo plano), así las cuentas
 * atrás nunca se quedan desfasadas.
 */
@Injectable({ providedIn: 'root' })
export class ClockService {
  private readonly _today = signal<IsoDate>(toIsoDate(new Date()));
  readonly today = this._today.asReadonly();

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const onVisible = () => {
      if (document.visibilityState === 'visible') this.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.scheduleMidnight();

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  refresh(): void {
    this._today.set(toIsoDate(new Date()));
  }

  private scheduleMidnight(): void {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    this.timer = setTimeout(() => {
      this.refresh();
      this.scheduleMidnight();
    }, midnight.getTime() - now.getTime());
  }
}
