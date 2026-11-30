import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { FinanceRepository } from './core/persistence/finance-repository';
import { SupabaseFinanceRepository } from './core/persistence/supabase.repository';
import { NotificationService } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { FinanceStore } from './core/state/finance.store';

const LIST_PATHS = ['/me-deben', '/compras'];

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
  private readonly repository = inject(FinanceRepository);

  /** Solo existe con Supabase: aviso si falla la sincronización. */
  protected readonly saveError =
    this.repository instanceof SupabaseFinanceRepository ? this.repository.saveError : null;

  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  private readonly listPath = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return LIST_PATHS.find((p) => path === p) ?? null;
  });
  /** La pestaña "Listas" está activa en cualquiera de sus dos páginas. */
  protected readonly onList = computed(() => this.listPath() !== null);
  /** Última lista abierta (para volver a ella desde la navegación). */
  protected readonly lastList = linkedSignal<string | null, string>({
    source: this.listPath,
    computation: (path, previous) => path ?? previous?.value ?? '/me-deben',
  });

  protected readonly avatarFailed = signal(false);
  protected readonly initial = computed(() =>
    (this.auth.displayName()[0] ?? this.auth.email()[0] ?? '·').toUpperCase(),
  );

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
}
