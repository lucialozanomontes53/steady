import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormField, form, maxLength, submit } from '@angular/forms/signals';
import { AuthService } from '../../core/auth/auth.service';
import { SessionService } from '../../core/auth/session.service';
import { ThemePreference, ThemeService } from '../../core/services/theme.service';

const PROVIDER_LABEL: Record<string, string> = { google: 'Google', email: 'Correo y contraseña' };

/** Perfil: quién eres, cómo entras, preferencias del dispositivo y cerrar sesión. */
@Component({
  selector: 'app-profile',
  imports: [FormField, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly session = inject(SessionService);

  protected readonly themes: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'Sistema' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Oscuro' },
  ];

  protected readonly initial = computed(() =>
    (this.auth.displayName()[0] ?? this.auth.email()[0] ?? '·').toUpperCase(),
  );
  protected readonly avatarFailed = signal(false);
  protected readonly providerLabel = computed(
    () =>
      this.auth
        .providers()
        .map((p) => PROVIDER_LABEL[p] ?? p)
        .join(' · ') || '—',
  );
  protected readonly memberSince = computed(() => {
    const created = this.auth.createdAt();
    return created
      ? new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(
          new Date(created),
        )
      : '';
  });

  // Nombre editable: se reinicia si cambia el del usuario.
  private readonly model = linkedSignal(() => ({ name: this.auth.displayName() }));
  protected readonly nameForm = form(this.model, (path) => {
    maxLength(path.name, 60, { message: 'Máximo 60 caracteres' });
  });
  protected readonly nameDirty = computed(
    () => this.model().name.trim() !== this.auth.displayName(),
  );
  protected readonly nameStatus = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');

  protected readonly signingOut = signal(false);

  protected async saveName(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.nameForm, async () => {
      this.nameStatus.set('saving');
      const result = await this.auth.updateDisplayName(this.model().name);
      this.nameStatus.set(result.ok ? 'saved' : 'error');
    });
  }

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    try {
      await this.session.signOut();
    } finally {
      this.signingOut.set(false);
    }
  }
}
