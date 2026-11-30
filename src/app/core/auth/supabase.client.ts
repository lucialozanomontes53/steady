import { InjectionToken } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { runtimeEnv } from '../../../environments/runtime-env';

/** ¿Hay proyecto de Supabase configurado? Si no, la app funciona en modo local sin cuentas. */
export const supabaseConfigured = Boolean(runtimeEnv.supabaseUrl && runtimeEnv.supabaseKey);

/**
 * ID de cliente web de Google para "Continuar con Google" (es público: va en la
 * página igualmente). Se puede cambiar con la variable GOOGLE_CLIENT_ID.
 */
export const GOOGLE_CLIENT_ID =
  runtimeEnv.googleClientId ||
  '190939615847-sma5om6o0jag487ngifqa85rd4eomnbk.apps.googleusercontent.com';

/**
 * Dirección con la que habla el navegador. En producción va por `/sb` del propio
 * dominio (Vercel lo reenvía a Supabase): algunas redes y Safari con Relay privado no
 * consiguen conectar con supabase.co directamente.
 */
export function supabaseBaseUrl(): string {
  return runtimeEnv.useProxy && typeof location !== 'undefined'
    ? `${location.origin}/sb`
    : runtimeEnv.supabaseUrl;
}

/** Clave de la sesión en localStorage: la misma con y sin proxy, para no perder sesiones. */
function storageKey(): string {
  const ref = supabaseConfigured ? new URL(runtimeEnv.supabaseUrl).hostname.split('.')[0] : 'local';
  return `sb-${ref}-auth-token`;
}

// Pista en la consola del navegador para saber qué modo ha salido del build.
console.info(
  supabaseConfigured
    ? `Steady: cuentas activas (${new URL(runtimeEnv.supabaseUrl).host}${runtimeEnv.useProxy ? ' vía /sb' : ''}).`
    : 'Steady: modo local, sin cuentas (el build no recibió SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY).',
);

/**
 * Cliente de Supabase, o `null` en modo local. Es un token para poder sustituirlo
 * por un doble en los tests.
 */
export const SUPABASE = new InjectionToken<SupabaseClient | null>('SUPABASE', {
  providedIn: 'root',
  factory: () =>
    supabaseConfigured
      ? createClient(supabaseBaseUrl(), runtimeEnv.supabaseKey, {
          auth: {
            flowType: 'pkce',
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: storageKey(),
          },
        })
      : null,
});
