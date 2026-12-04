import {
  Component,
  DOCUMENT,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { FinanceRepository } from './core/persistence/finance-repository';
import { SupabaseFinanceRepository } from './core/persistence/supabase.repository';
import { NotificationService } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { FinanceStore } from './core/state/finance.store';

/** Secciones que viven en el menú «Más» (no caben en la barra). */
const MORE_SECTIONS = ['/ahorros', '/estadisticas', '/compras', '/me-deben'];

@Component({
  selector: 'app-root',
  host: {
    '(document:keydown.escape)': 'moreOpen.set(false)',
    '(document:pointerdown)': 'closeMoreOnOutside($event)',
  },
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
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /**
   * Menú «Más» abierto. Se cierra al elegir, al navegar, al tocar fuera
   * (también otra pestaña de la barra o la cabecera) o con Escape.
   */
  protected readonly moreOpen = signal(false);
  /** «Más» se marca como activo si estás en una de sus secciones. */
  protected readonly moreActive = computed(() =>
    MORE_SECTIONS.some((s) => this.url().split(/[?#]/)[0].startsWith(s)),
  );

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

  /**
   * Toque fuera del menú: lo cierra. La barra inferior y la cabecera quedan por
   * encima del fondo que cubre el contenido, así que sus toques no llegaban a él.
   * El propio fondo se ignora aquí: cierra con su `click` y así el toque no
   * atraviesa hasta lo que hay debajo.
   */
  protected closeMoreOnOutside(event: PointerEvent): void {
    if (!this.moreOpen()) return;
    const target = event.target as Element | null;
    if (target?.closest('.more, .more-backdrop')) return;
    this.moreOpen.set(false);
  }

  constructor() {
    // Cualquier navegación (pestañas, atrás del navegador, enlaces) cierra «Más».
    effect(() => {
      this.url();
      untracked(() => this.moreOpen.set(false));
    });

    // Arranca el vigilante de recordatorios nativos.
    inject(NotificationService);

    // La app ya tiene sesión y datos (los carga el inicializador): fuera la pantalla de carga.
    const document = inject(DOCUMENT);
    afterNextRender(() => hideSplash(document));
  }
}

/** Desvanece la pantalla de carga de `index.html` y la quita del DOM. */
function hideSplash(document: Document): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.classList.add('out');
  // Sin transición (movimiento reducido) `transitionend` no llega: plan B.
  const remove = () => splash.remove();
  splash.addEventListener('transitionend', remove, { once: true });
  setTimeout(remove, 400);
}
