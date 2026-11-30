import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { SessionService } from './core/auth/session.service';
import { FinanceRepository } from './core/persistence/finance-repository';
import { SupabaseFinanceRepository } from './core/persistence/supabase.repository';
import { NotificationService } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { FinanceStore } from './core/state/finance.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(FinanceStore);
  private readonly session = inject(SessionService);
  private readonly repository = inject(FinanceRepository);

  /** Solo existe con Supabase: aviso si falla la sincronización. */
  protected readonly saveError =
    this.repository instanceof SupabaseFinanceRepository ? this.repository.saveError : null;

  protected readonly menuOpen = signal(false);
  protected readonly signingOut = signal(false);
  protected readonly initial = computed(() => (this.auth.email()[0] ?? '·').toUpperCase());

  protected readonly themeLabel = computed(() => {
    switch (this.theme.preference()) {
      case 'light':
        return 'Tema claro';
      case 'dark':
        return 'Tema oscuro';
      default:
        return 'Tema del sistema';
    }
  });

  constructor() {
    // Arranca el vigilante de recordatorios nativos.
    inject(NotificationService);
  }

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    try {
      await this.session.signOut();
      this.menuOpen.set(false);
    } finally {
      this.signingOut.set(false);
    }
  }
}
