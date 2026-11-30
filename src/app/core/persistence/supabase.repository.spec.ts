import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { SUPABASE } from '../auth/supabase.client';
import { createDefaultData } from './default-data';
import { STORAGE_KEY } from './local-storage.repository';
import { SAVE_DELAY_MS, SupabaseFinanceRepository } from './supabase.repository';

describe('SupabaseFinanceRepository', () => {
  const userId = signal<string | null>('u1');
  let row: unknown;
  let selectError: unknown;
  let upsertError: unknown;
  let upserts: unknown[];

  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: row, error: selectError }) }),
      }),
      upsert: async (value: unknown) => {
        upserts.push(value);
        return { error: upsertError };
      },
    }),
  };

  let repo: SupabaseFinanceRepository;
  const sample = createDefaultData('2026-11-30');

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    userId.set('u1');
    row = null;
    selectError = null;
    upsertError = null;
    upserts = [];
    TestBed.configureTestingModule({
      providers: [
        SupabaseFinanceRepository,
        { provide: SUPABASE, useValue: client },
        { provide: AuthService, useValue: { userId } },
      ],
    });
    repo = TestBed.inject(SupabaseFinanceRepository);
  });

  afterEach(() => vi.useRealTimers());

  it('carga la fila del usuario', async () => {
    row = { data: { ...sample, salaryCents: 150000 } };
    expect((await repo.load())?.salaryCents).toBe(150000);
  });

  it('lanza si la lectura falla (para no pisar datos buenos)', async () => {
    selectError = { message: 'offline' };
    await expect(repo.load()).rejects.toBeTruthy();
  });

  it('agrupa cambios seguidos en una sola escritura', async () => {
    await repo.save({ ...sample, salaryCents: 1 });
    await repo.save({ ...sample, salaryCents: 2 });
    expect(upserts).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(upserts).toEqual([{ user_id: 'u1', data: { ...sample, salaryCents: 2 } }]);
  });

  it('migra los datos del navegador en el primer acceso y luego los borra', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sample, salaryCents: 99 }));
    const loaded = await repo.load();
    expect(loaded?.salaryCents).toBe(99);

    await repo.save(loaded!);
    await repo.flush();
    expect(upserts).toHaveLength(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('si ya hay datos en la nube, no toca los del navegador', async () => {
    row = { data: sample };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sample, salaryCents: 99 }));
    await repo.load();
    await repo.save(sample);
    await repo.flush();
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('marca el error al guardar y conserva el cambio para reintentar', async () => {
    upsertError = { message: 'offline' };
    await repo.save(sample);
    await repo.flush();
    expect(repo.saveError()).toBe(true);
    upsertError = null;
    await repo.flush();
    expect(upserts).toHaveLength(2);
    expect(repo.saveError()).toBe(false);
  });
});
