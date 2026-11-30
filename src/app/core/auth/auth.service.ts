import { Injectable, computed, inject, signal } from '@angular/core';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import { SUPABASE } from './supabase.client';

/**
 * - `disabled`: sin Supabase configurado, la app no pide cuenta (modo local).
 * - `loading`: comprobando la sesión guardada o canjeando la vuelta de Google.
 */
export type AuthStatus = 'disabled' | 'loading' | 'signed-in' | 'signed-out';

export type AuthResult = { ok: true; needsConfirmation?: boolean } | { ok: false; message: string };

/** Sesión del usuario sobre Supabase Auth, expuesta como signals. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = inject(SUPABASE);

  readonly enabled = this.client !== null;

  private readonly session = signal<Session | null>(null);
  private readonly initialized = signal(false);

  readonly user = computed<User | null>(() => this.session()?.user ?? null);
  readonly userId = computed(() => this.user()?.id ?? null);
  readonly email = computed(() => this.user()?.email ?? '');
  /**
   * Datos de perfil: primero los del usuario y, si faltan, los de sus identidades
   * (Google). Si la cuenta se creó con correo y luego entró con Google, la foto
   * solo está en la identidad de Google.
   */
  private readonly profileData = computed<Record<string, unknown>[]>(() => {
    const user = this.user();
    if (!user) return [];
    const identities = (user.identities ?? []).map((i) => i.identity_data ?? {});
    return [user.user_metadata ?? {}, ...identities];
  });

  /** Nombre visible: el que puso el usuario o el que trae Google. Solo para mostrar. */
  readonly displayName = computed(() => {
    const [own = {}, ...rest] = this.profileData();
    if (typeof own['display_name'] === 'string' && own['display_name'].trim()) {
      return own['display_name'].trim();
    }
    return firstString([own, ...rest], ['full_name', 'name']) ?? '';
  });

  /** Foto de perfil de Google, si la hay. */
  readonly avatarUrl = computed(() => {
    const url = firstString(this.profileData(), ['avatar_url', 'picture']);
    return url?.startsWith('https://') ? url : null;
  });

  /** Cómo entra: 'google', 'email'… */
  readonly providers = computed<string[]>(() => {
    const app = this.user()?.app_metadata ?? {};
    const list = app['providers'];
    return Array.isArray(list)
      ? list.map(String)
      : app['provider']
        ? [String(app['provider'])]
        : [];
  });
  readonly createdAt = computed(() => this.user()?.created_at ?? null);
  readonly status = computed<AuthStatus>(() => {
    if (!this.enabled) return 'disabled';
    if (!this.initialized()) return 'loading';
    return this.session() ? 'signed-in' : 'signed-out';
  });

  private readonly listeners: ((userId: string | null) => void)[] = [];

  /** Recupera la sesión (y canjea la vuelta de Google si la hay). Se llama al arrancar. */
  async init(): Promise<void> {
    if (!this.client || this.initialized()) return;
    await this.verifyEmailLink();
    const { data } = await this.client.auth.getSession();
    this.session.set(data.session);
    this.initialized.set(true);

    this.client.auth.onAuthStateChange((_event, session) => {
      const before = this.userId();
      this.session.set(session);
      const after = this.userId();
      // Diferido: Supabase pide no llamar a su API dentro de este callback.
      if (before !== after) setTimeout(() => this.listeners.forEach((fn) => fn(after)));
    });
  }

  /**
   * Enlaces de confirmación de correo que apuntan a la app (`?token_hash=…&type=…`)
   * en lugar de a supabase.co: se validan aquí y se limpia la dirección.
   */
  private async verifyEmailLink(): Promise<void> {
    if (!this.client || typeof location === 'undefined') return;
    const url = new URL(location.href);
    const tokenHash = url.searchParams.get('token_hash');
    const type = url.searchParams.get('type');
    if (!tokenHash || !type) return;
    const { error } = await this.client.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as 'email' | 'signup' | 'recovery' | 'invite' | 'magiclink' | 'email_change',
    });
    if (error) console.error('Steady: el enlace de confirmación no es válido o ha caducado', error);
    url.searchParams.delete('token_hash');
    url.searchParams.delete('type');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  /** Avisa cuando entra, sale o cambia el usuario (no en cada refresco del token). */
  onUserChange(fn: (userId: string | null) => void): void {
    this.listeners.push(fn);
  }

  /** `returnPath`: ruta de la app a la que vuelve Google (Resumen por defecto). */
  async signInWithGoogle(returnPath = '/'): Promise<AuthResult> {
    if (!this.client) return disabled();
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}${returnPath}` },
    });
    // Si va bien, el navegador ya se está yendo a Google.
    return error ? fail(error) : { ok: true };
  }

  /** Google sin redirección: ID token del botón de Google, validado por Supabase. */
  async signInWithGoogleIdToken(idToken: string, nonce: string): Promise<AuthResult> {
    if (!this.client) return disabled();
    const { error } = await this.client.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
      nonce,
    });
    return error ? fail(error) : { ok: true };
  }

  async signInWithPassword(email: string, password: string): Promise<AuthResult> {
    if (!this.client) return disabled();
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    return error ? fail(error) : { ok: true };
  }

  async signUp(email: string, password: string): Promise<AuthResult> {
    if (!this.client) return disabled();
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${location.origin}/` },
    });
    if (error) return fail(error);
    // Con la confirmación por correo activada no hay sesión hasta pulsar el enlace.
    return { ok: true, needsConfirmation: !data.session };
  }

  /** Cambia el nombre visible (se guarda en los metadatos del usuario). */
  async updateDisplayName(name: string): Promise<AuthResult> {
    if (!this.client) return disabled();
    const { data, error } = await this.client.auth.updateUser({
      data: { display_name: name.trim() },
    });
    if (error) return fail(error);
    // Refleja el cambio al momento sin esperar al evento de Supabase.
    const session = this.session();
    if (session && data.user) this.session.set({ ...session, user: data.user });
    return { ok: true };
  }

  async signOut(): Promise<void> {
    await this.client?.auth.signOut();
  }
}

/** Primer texto no vacío de `keys` en la lista de objetos. */
function firstString(sources: Record<string, unknown>[], keys: string[]): string | null {
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }
  return null;
}

function disabled(): AuthResult {
  return { ok: false, message: 'Las cuentas no están configuradas en esta versión.' };
}

function fail(error: AuthError): AuthResult {
  return { ok: false, message: authErrorMessage(error) };
}

/** Traduce los errores de Supabase Auth a mensajes cortos en español. */
export function authErrorMessage(error: Pick<AuthError, 'code' | 'message'>): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Correo o contraseña incorrectos.';
    case 'email_not_confirmed':
      return 'Confirma tu correo con el enlace que te enviamos antes de entrar.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Ya hay una cuenta con ese correo. Prueba a entrar.';
    case 'weak_password':
      return 'La contraseña es demasiado débil. Usa al menos 8 caracteres.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Demasiados intentos. Espera un poco y vuelve a probar.';
    case 'email_address_invalid':
      return 'Ese correo no parece válido.';
    case 'signup_disabled':
      return 'El registro de cuentas está desactivado.';
    default:
      return 'No se ha podido completar. Inténtalo de nuevo.';
  }
}
