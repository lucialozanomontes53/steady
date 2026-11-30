import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FinanceStore } from '../state/finance.store';
import { AuthService } from './auth.service';
import { takeReturnUrl } from './return-url';

/**
 * Une la sesión con los datos: al entrar carga los datos de ese usuario y al
 * salir deja la app vacía y vuelve a la pantalla de acceso.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly store = inject(FinanceStore);
  private readonly router = inject(Router);

  /** Arranque (antes de pintar): sesión guardada y, si hay, sus datos. */
  async start(): Promise<void> {
    await this.auth.init();
    if (this.auth.status() !== 'signed-out') await this.store.init();

    this.auth.onUserChange(async (userId) => {
      if (userId) {
        await this.store.init();
        // Tras entrar: Resumen, o la sección que se intentaba abrir.
        await this.router.navigateByUrl(takeReturnUrl(), { replaceUrl: true });
      } else {
        await this.store.reset();
        await this.router.navigateByUrl('/entrar');
      }
    });
  }

  /** Sube los cambios pendientes mientras aún hay sesión y luego la cierra. */
  async signOut(): Promise<void> {
    await this.store.flush();
    await this.auth.signOut();
  }
}
