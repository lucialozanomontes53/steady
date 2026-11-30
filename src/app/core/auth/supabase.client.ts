import { InjectionToken } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { runtimeEnv } from '../../../environments/runtime-env';

/** ¿Hay proyecto de Supabase configurado? Si no, la app funciona en modo local sin cuentas. */
export const supabaseConfigured = Boolean(runtimeEnv.supabaseUrl && runtimeEnv.supabaseKey);

/**
 * Cliente de Supabase, o `null` en modo local. Es un token para poder sustituirlo
 * por un doble en los tests.
 */
export const SUPABASE = new InjectionToken<SupabaseClient | null>('SUPABASE', {
  providedIn: 'root',
  factory: () =>
    supabaseConfigured
      ? createClient(runtimeEnv.supabaseUrl, runtimeEnv.supabaseKey, {
          auth: {
            flowType: 'pkce', // Google vuelve con ?code= y el cliente lo canjea al iniciar.
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
      : null,
});
