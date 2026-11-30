import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEGAL } from './legal.config';

export type LegalDoc = 'privacidad' | 'condiciones';

/**
 * Política de privacidad y condiciones de uso. Públicas (sin sesión): Google las
 * exige para publicar el acceso con Google.
 */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink],
  templateUrl: './legal-page.html',
  styleUrl: './legal-page.css',
})
export class LegalPage {
  /** Viene de `data` de la ruta. */
  readonly doc = input.required<LegalDoc>();
  protected readonly legal = LEGAL;
}
