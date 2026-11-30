import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/**
 * Selector entre las dos listas aparte ("Me deben" y "Compras"), que comparten una
 * sola pestaña en la navegación para no recargar la cabecera.
 */
@Component({
  selector: 'app-lists-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="segmented tabs" aria-label="Listas">
      <a routerLink="/me-deben" routerLinkActive="on" ariaCurrentWhenActive="page">Me deben</a>
      <a routerLink="/compras" routerLinkActive="on" ariaCurrentWhenActive="page">Compras</a>
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    .tabs {
      display: flex;
      width: 100%;
    }
    .tabs a {
      flex: 1;
      padding: 8px 14px;
      border-radius: 8px;
      color: var(--muted);
      font-size: 0.9rem;
      text-align: center;
      text-decoration: none;
    }
    .tabs a.on {
      background: var(--surface);
      color: var(--text);
      box-shadow: var(--shadow);
    }
  `,
})
export class ListsTabs {}
