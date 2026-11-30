import { Injectable } from '@angular/core';

/** Lo mínimo que usamos de Google Identity Services (https://accounts.google.com/gsi/client). */
interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    nonce: string;
    ux_mode: 'popup';
    context: 'signin';
    itp_support: boolean;
    use_fedcm_for_button: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/**
 * Botón oficial de Google que devuelve un *ID token* en la propia página (sin
 * redirigir a supabase.co). Luego Supabase lo valida con `signInWithIdToken`.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentity {
  private script: Promise<GoogleId> | null = null;

  /** Carga el script de Google una sola vez. Rechaza si no se puede cargar. */
  load(): Promise<GoogleId> {
    this.script ??= new Promise<GoogleId>((resolve, reject) => {
      if (window.google?.accounts?.id) return resolve(window.google.accounts.id);
      const el = document.createElement('script');
      el.src = SCRIPT_URL;
      el.async = true;
      el.onload = () =>
        window.google?.accounts?.id
          ? resolve(window.google.accounts.id)
          : reject(new Error('Google Identity no disponible'));
      el.onerror = () => reject(new Error('No se pudo cargar Google Identity'));
      document.head.append(el);
    }).catch((error) => {
      this.script = null; // permite reintentar
      throw error;
    });
    return this.script;
  }

  /**
   * Pinta el botón en `parent`. Al elegir cuenta llama a `onCredential` con el
   * ID token y el nonce original (Google recibe solo su hash).
   */
  async renderButton(
    parent: HTMLElement,
    clientId: string,
    dark: boolean,
    onCredential: (idToken: string, nonce: string) => void,
  ): Promise<void> {
    const google = await this.load();
    const nonce = randomNonce();
    google.initialize({
      client_id: clientId,
      callback: ({ credential }) => onCredential(credential, nonce),
      nonce: await sha256Hex(nonce),
      ux_mode: 'popup',
      context: 'signin',
      itp_support: true,
      use_fedcm_for_button: true,
    });
    parent.replaceChildren();
    google.renderButton(parent, {
      type: 'standard',
      theme: dark ? 'filled_black' : 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'center',
      locale: 'es',
      width: Math.min(400, Math.max(200, Math.floor(parent.clientWidth))),
    });
  }
}

export function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
