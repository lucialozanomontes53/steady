import {
  Component,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormField, email, form, required, submit, validate } from '@angular/forms/signals';
import { AuthResult, AuthService } from '../../core/auth/auth.service';
import { GoogleIdentity } from '../../core/auth/google-identity';
import { GOOGLE_CLIENT_ID } from '../../core/auth/supabase.client';
import { ThemeService } from '../../core/services/theme.service';
import { rememberReturnUrl, takeReturnUrl } from '../../core/auth/return-url';

type Mode = 'signin' | 'signup';

interface Credentials {
  email: string;
  password: string;
}

export const MIN_PASSWORD = 8;

/**
 * Pantalla de acceso: Google en un toque o correo y contraseña, para entrar o
 * crear cuenta. Sin popups: Google redirige y vuelve a la app.
 */
@Component({
  selector: 'app-login',
  imports: [FormField, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly googleIdentity = inject(GoogleIdentity);
  private readonly theme = inject(ThemeService);

  /**
   * - `gis`: botón oficial de Google en la página (no pasa por supabase.co).
   * - `redirect`: si el botón de Google no carga, el acceso clásico por redirección.
   */
  protected readonly googleMode = signal<'loading' | 'gis' | 'redirect'>('loading');
  private readonly googleHost = viewChild<ElementRef<HTMLElement>>('googleBtn');
  private rendered = false;

  protected readonly mode = signal<Mode>('signin');
  protected readonly busy = signal<'google' | 'email' | null>(null);
  protected readonly error = signal('');
  protected readonly info = signal('');

  private readonly model = signal<Credentials>({ email: '', password: '' });

  protected readonly loginForm = form(this.model, (path) => {
    required(path.email, { message: 'Escribe tu correo' });
    email(path.email, { message: 'Ese correo no parece válido' });
    required(path.password, { message: 'Escribe tu contraseña' });
    validate(path.password, ({ value }) =>
      this.mode() === 'signup' && value().length > 0 && value().length < MIN_PASSWORD
        ? { kind: 'minLength', message: `Mínimo ${MIN_PASSWORD} caracteres` }
        : null,
    );
  });

  constructor() {
    afterNextRender(() => void this.renderGoogle());
    // Re-pinta el botón de Google si cambia el tema.
    effect(() => {
      this.theme.preference();
      if (this.rendered) void this.renderGoogle();
    });
  }

  private async renderGoogle(): Promise<void> {
    const host = this.googleHost()?.nativeElement;
    if (!host) return;
    try {
      await this.googleIdentity.renderButton(
        host,
        GOOGLE_CLIENT_ID,
        isDark(),
        (token, nonce) => void this.googleCredential(token, nonce),
      );
      this.rendered = true;
      this.googleMode.set('gis');
    } catch (error) {
      console.warn('Steady: botón de Google no disponible, uso la redirección', error);
      this.googleMode.set('redirect');
    }
  }

  private async googleCredential(idToken: string, nonce: string): Promise<void> {
    this.reset('google');
    const result = await this.auth.signInWithGoogleIdToken(idToken, nonce);
    // Si va bien, la sesión carga tus datos y te lleva al Resumen.
    this.finish(result);
    if (result.ok) this.busy.set(null);
  }

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
    this.error.set('');
    this.info.set('');
  }

  protected async google(): Promise<void> {
    this.reset('google');
    // Google vuelve directamente a la sección que se intentaba abrir (o al Resumen).
    const returnPath = takeReturnUrl();
    const result = await this.auth.signInWithGoogle(returnPath);
    // Si va bien, el navegador se va a Google: solo volvemos aquí con error.
    if (!result.ok) {
      rememberReturnUrl(returnPath);
      this.finish(result);
    }
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.loginForm, async () => {
      this.reset('email');
      const { email, password } = this.model();
      const result =
        this.mode() === 'signin'
          ? await this.auth.signInWithPassword(email.trim(), password)
          : await this.auth.signUp(email.trim(), password);
      this.finish(result);
      // Al entrar, la sesión carga tus datos y te lleva al Resumen.
    });
  }

  private reset(busy: 'google' | 'email'): void {
    this.busy.set(busy);
    this.error.set('');
    this.info.set('');
  }

  private finish(result: AuthResult): void {
    if (!result.ok) {
      this.busy.set(null);
      this.error.set(result.message);
    } else if (result.needsConfirmation) {
      this.busy.set(null);
      this.info.set(
        `Te hemos enviado un correo a ${this.model().email.trim()}. Pulsa el enlace para activar la cuenta.`,
      );
      this.mode.set('signin');
    }
  }
}

/** ¿Se ve la app en oscuro ahora mismo? */
function isDark(): boolean {
  const forced = document.documentElement.getAttribute('data-theme');
  if (forced) return forced === 'dark';
  return matchMedia('(prefers-color-scheme: dark)').matches;
}
