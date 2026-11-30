-- Steady · datos de cada usuario.
--
-- Una fila por usuario con todo su `SteadyData` en JSON (mismo formato que el
-- localStorage). La app valida y migra el contenido con `normalizeData`.

create table if not exists public.steady_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

comment on table public.steady_data is 'Datos financieros de Steady, uno por usuario.';

-- Seguridad: cada usuario solo ve y modifica su propia fila.
alter table public.steady_data enable row level security;

create policy "steady_data: leer la propia"
  on public.steady_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "steady_data: crear la propia"
  on public.steady_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "steady_data: actualizar la propia"
  on public.steady_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "steady_data: borrar la propia"
  on public.steady_data for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Acceso a la tabla desde la API de datos solo para usuarios con sesión.
revoke all on public.steady_data from anon;
grant select, insert, update, delete on public.steady_data to authenticated;

-- Mantiene updated_at al día.
create or replace function public.steady_touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.steady_touch_updated_at() from public, anon, authenticated;

create trigger steady_data_touch_updated_at
  before update on public.steady_data
  for each row execute function public.steady_touch_updated_at();
