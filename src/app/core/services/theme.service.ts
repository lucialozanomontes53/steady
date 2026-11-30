import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_KEY = 'steady.theme';

/**
 * Tema claro/oscuro. Por defecto sigue al sistema; el usuario puede fijarlo.
 * Es una preferencia del dispositivo, no un dato financiero, por eso se guarda
 * aparte y no viajará a Supabase.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly preference = signal<ThemePreference>(readPreference());

  constructor() {
    effect(() => {
      const pref = this.preference();
      const root = this.document.documentElement;
      if (pref === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', pref);
      try {
        localStorage.setItem(THEME_KEY, pref);
      } catch {
        /* almacenamiento no disponible */
      }
    });
  }

  /** Rota sistema → claro → oscuro. */
  cycle(): void {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(this.preference()) + 1) % order.length];
    this.preference.set(next);
  }
}

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}
