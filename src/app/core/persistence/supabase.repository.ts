import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { SUPABASE } from '../auth/supabase.client';
import { SteadyData } from '../models/finance.models';
import { FinanceRepository } from './finance-repository';
import { LocalStorageFinanceRepository, STORAGE_KEY } from './local-storage.repository';

export const TABLE = 'steady_data';
/** Agrupa cambios seguidos (teclear un importe) en una sola escritura. */
export const SAVE_DELAY_MS = 600;

/**
 * Datos de cada usuario en Supabase: una fila por usuario en `steady_data`
 * protegida con RLS (ver `supabase/migrations`).
 *
 * Migración: si el usuario aún no tiene fila y en este navegador hay datos de
 * antes de tener cuenta, se usan esos datos y, cuando se han subido, se borran
 * del navegador para que no los herede otra cuenta.
 */
@Injectable()
export class SupabaseFinanceRepository extends FinanceRepository {
  private readonly client = inject(SUPABASE);
  private readonly auth = inject(AuthService);
  private readonly local = new LocalStorageFinanceRepository();

  /** Último error al guardar (se muestra un aviso discreto). */
  readonly saveError = signal(false);

  private pending: { userId: string; data: SteadyData } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private migratingLocal = false;

  constructor() {
    super();
    // Si se cierra la pestaña con cambios sin subir, intenta subirlos.
    addEventListener('pagehide', () => void this.flush());
  }

  override async load(): Promise<SteadyData | null> {
    const userId = this.auth.userId();
    if (!this.client || !userId) return null;

    const { data, error } = await this.client
      .from(TABLE)
      .select('data')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (data) return data.data as SteadyData;

    const localData = await this.local.load();
    this.migratingLocal = localData !== null;
    return localData;
  }

  override async save(data: SteadyData): Promise<void> {
    const userId = this.auth.userId();
    if (!userId) return;
    this.pending = { userId, data };
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), SAVE_DELAY_MS);
  }

  override async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const job = this.pending;
    this.pending = null;
    if (!this.client || !job) return;

    const { error } = await this.client
      .from(TABLE)
      .upsert({ user_id: job.userId, data: job.data }, { onConflict: 'user_id' });
    this.saveError.set(Boolean(error));
    if (error) {
      console.error('Steady: no se han podido guardar los datos', error);
      // Se reintenta con el próximo cambio, salvo que ya haya uno más nuevo.
      this.pending ??= job;
      return;
    }
    if (this.migratingLocal) {
      this.migratingLocal = false;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Almacenamiento bloqueado: no pasa nada.
      }
    }
  }
}
