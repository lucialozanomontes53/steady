# Steady

App web minimalista de finanzas personales. Introduces tu sueldo mensual y ves de un vistazo
tres cubos: **gastos fijos**, **ahorro** y **ocio disponible**, además de los próximos cargos
con cuenta atrás y recordatorios.

> Este archivo es la referencia del proyecto para Claude. **Se actualiza cada vez que se mergea
> un PR autorizado por Lu** (qué se añadió, decisiones nuevas, roadmap).

## Reglas de trabajo

- Interfaz y comentarios en **español**; nombres técnicos claros y coherentes.
- **Conventional Commits** en todos los commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`, `style:`).
- **No abrir pull requests sin que Lu haya revisado el trabajo.** Se empuja a la rama, se resume lo hecho y se espera su visto bueno.
- Tras cada merge, actualizar este `CLAUDE.md` (roadmap e historial de cambios).
- Los PR se integran con *rebase* o *squash* con título convencional, para que todo commit de `main` siga Conventional Commits.
- Ir por pasos: primero la base, luego cada extra por separado.

## Stack

- Angular 22 (cumple "Angular 21+"): componentes **standalone**, **zoneless** (sin zone.js), control de flujo nativo (`@if`, `@for`, `@switch`).
- Estado con **Signals** (`signal`, `computed`, `effect`, `linkedSignal`).
- Formularios con **Signal Forms** (`@angular/forms/signals`, directiva `[formField]`).
- Tests con **Vitest** (`ng test`).
- Persistencia en `localStorage` mediante `effect`. Sin backend ni librerías de UI/calendario.
- TypeScript estricto, `lib` ES2024.

## Historial de cambios

| PR | Fecha | Qué |
|----|-------|-----|
| #1 | 2026-11-30 | Base de la app: Resumen, Plan, Calendario, modo oscuro, `FinanceStore` con signals y persistencia local. |
| #2 | 2026-11-30 | Actualización de este `CLAUDE.md` tras la base. |
| #3 | 2026-11-30 | `vercel.json` con rewrite SPA para recargar rutas sin 404. |

## Comandos

```bash
npm start              # ng serve en http://localhost:4200
npm test               # Vitest (ng test)
npx ng test --watch=false
npm run build          # build de producción en dist/steady
```

## Despliegue

- El repo está conectado a **Vercel** (proyecto `steady`): `main` se despliega a producción y cada rama genera una preview.
- `vercel.json` reescribe cualquier ruta a `index.html` (SPA); los estáticos se sirven antes.

## Estructura

```
src/app/
  core/
    models/finance.models.ts        # Tipos del dominio (SteadyData y compañía)
    persistence/
      finance-repository.ts         # Contrato abstracto (async) de persistencia
      local-storage.repository.ts   # Implementación actual (clave `steady.data`)
      default-data.ts               # Datos iniciales + normalización/migraciones
    state/finance.store.ts          # FinanceStore: única fuente de verdad
    services/
      clock.service.ts              # signal `today`, se refresca a medianoche y al volver a la pestaña
      theme.service.ts              # Tema sistema/claro/oscuro (clave `steady.theme`)
      notification.service.ts       # Notificaciones nativas (clave `steady.notified`)
    utils/                          # date.utils, money, id (funciones puras)
  features/
    dashboard/                      # Resumen: sueldo, cubos, próximos cargos, ocio, Nuevo mes
    plan/                           # Gastos fijos (CRUD), ahorro % / €, recordatorios
    calendar/                       # Cuadrícula mensual + lista de próximos cargos
  shared/
    pipes/                          # money, monthLabel, shortDate
    ui/                             # upcoming-list, alert-list, labels
```

Rutas (lazy): `/` Resumen, `/plan`, `/calendario`.

## Modelo de datos (resumen)

- Importes en **céntimos** (enteros). Fechas como texto local `YYYY-MM-DD`; meses como `YYYY-MM`.
- `SteadyData` (con `schemaVersion: 1`): `salaryCents`, `fixedExpenses[]`, `savings`, `settings`, `currentMonth`, `history[]`.
- `FixedExpense`: `name`, `amountCents`, `chargeDay` (1-31, se ajusta al último día en meses cortos), `periodicity` (`monthly` | `quarterly` | `yearly`), `anchorMonth` (mes de referencia para trimestral/anual), `active`, `reminderDays` (0/1/3/7 o `null` = por defecto).
- `SavingsRule`: `mode` (`percent` | `amount`) y ambos valores guardados; se muestra la equivalencia del otro modo.
- `MonthState`: `period`, `leisure[]` (gastos de ocio) y `paidCharges[]` (preparado, sin UI).
- `MonthSnapshot`: foto de un mes cerrado que guarda "Nuevo mes" en `history` (sin UI todavía).

## Decisiones clave

- **Cálculos derivados nunca se guardan**: balances, cuenta atrás y alertas son `computed` en `FinanceStore`.
- **Gastos fijos del mes = cargos que caen en ese mes** (un anual solo cuenta el mes en que se cobra). La provisión mensual de anuales llegará como extra.
- **Persistencia intercambiable**: el store solo conoce `FinanceRepository`. Para Supabase basta con otra implementación en `app.config.ts`. Los datos se cargan con `provideAppInitializer` antes de pintar.
- **Nuevo mes**: guarda una foto en `history`, reinicia el ocio y mantiene plantilla, sueldo y ahorro. Si el mes natural cambia, el Resumen lo sugiere con un banner.
- **Recordatorios**: banners discretos dentro de la app (descartables) + notificaciones nativas opcionales con permiso explícito. Solo avisan con la app abierta (avisos con la app cerrada requerirían push + servidor).
- **Tema**: tokens CSS en `:root`, oscuro por `prefers-color-scheme` o forzado con `[data-theme]`. Es preferencia del dispositivo, se guarda aparte de los datos financieros.
- **Entrada de importes** en formato español (`12,50`, `1.200`) con `parseEuroInput`.
- Confirmaciones en línea (sin `confirm()` ni popups).

## Roadmap

Hecho:
- [x] Base (PR #1, mergeado el 2026-11-30): sueldo, gastos fijos con día/periodicidad, ahorro % / €, ocio, próximos cargos con cuenta atrás, calendario mensual, recordatorios, alertas de exceso, Nuevo mes, modo oscuro, persistencia local.

Siguiente (elegido por Lu):
- [ ] Historial de meses (UI sobre `history`).
- [ ] Provisión de gastos anuales/trimestrales (apartar la parte mensual).
- [ ] Marcar cargos como pagados (usa `currentMonth.paidCharges`).
- [ ] Exportar / importar JSON (validar con `normalizeData`).
- [ ] Fase 2: Supabase (auth + `SupabaseFinanceRepository`).
