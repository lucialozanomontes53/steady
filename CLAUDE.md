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
- Los PR se integran con *rebase* para conservar los commits convencionales en `main`.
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
| #4 | 2026-11-30 | Cuentas con Supabase Auth (Google y correo), datos por usuario en Supabase con RLS, migración desde localStorage, pantallas `/entrar` y `/perfil`. |
| #6 | 2026-11-30 | Páginas públicas `/privacidad` y `/condiciones` (requisito de Google OAuth), enlazadas desde `/entrar` y el perfil. |
| #8 | 2026-11-30 | Entrar con Google en redes que bloquean supabase.co: Supabase vía `/sb` del propio dominio y Google Identity Services con `signInWithIdToken`. |
| #10 | 2026-11-30 | Sección **Me deben** (`/me-deben`): dinero que otros deben, cobros totales o parciales, fecha límite, total pendiente en el Resumen. |
| #12 | 2026-11-30 | Sección **Compras** (`/compras`): futuras compras con precio, enlace, prioridad y nota; "cabe en el ocio"; al comprar, opción de restarla del ocio. En móvil, navegación en barra inferior con iconos. |
| #14 | 2026-11-30 | Barra inferior en iPhone: `viewport-fit=cover` y zonas seguras (barra de inicio e isla), fondo opaco, sección activa con pastilla. |
| #16 | 2026-12-01 | **Pagos del mes** (check por cargo en el Resumen), **historial** (`/historial`), calendario con el nombre y color de cada cargo, color por gasto fijo y menos margen lateral en móvil. |
| #18 | 2026-12-01 | **Gastos del mes** (gastos puntuales con categoría y fecha, reparto por categoría, categoría en el historial) y tarjeta única **Cargos del mes** (fusiona próximos cargos y pagos del mes). |
| #20 | 2026-12-01 | El calendario muestra también los **gastos puntuales** de cada día (color de su categoría; los meses cerrados, desde el historial). |
| #22 | 2026-12-01 | **Día de cobro** (el mes va de cobro a cobro), tarjeta **Ingresos del mes** (sueldo cobrado con fecha + ingresos extra con origen, suman al ocio), ingresos en calendario e historial. |
| #24 | 2026-12-01 | Sin check de «Sueldo cobrado»; el número grande del Resumen es el **total del mes** (sueldo + extras) con desglose debajo; sin «de X» bajo Ocio restante; campos de fecha en **día/mes/año**. |
| #26 | 2026-12-01 | Arreglo: en una cuenta sin meses cerrados, elegir el día de cobro abre el mes en curso en vez de pedir cerrar el anterior. |
| #28 | 2026-12-01 | **Logo** (pulso que se calma, azul) como favicon, icono de iPhone y en la cabecera; **paleta azul, blanca y negra**; campo de fecha que ya no se desborda; cargos pagados con su color en el calendario. |
| #30 | 2026-12-01 | **Deslizar para borrar**: en todas las listas, deslizar la fila a la izquierda muestra la papelera (sustituye las X y las confirmaciones «Eliminar / No»). |
| #32 | 2026-12-02 | Sin **barras de scroll** visibles en toda la app (se sigue desplazando igual). |
| #34 | 2026-12-02 | **Estadísticas** (`/estadisticas`: Mes, Año y Previsión de ahorro con simulación «¿y si ahorras más?») y botón **«Más»** en la navegación con menú flotante (Estadísticas, Compras, Me deben). |
| #36 | 2026-12-02 | En móvil, el menú «Más» se abre abajo a la derecha, encima del botón. |
| #38 | 2026-12-03 | **Ahorros**: al cerrar el mes, pasar lo que sobró (todo o parte) a ahorros o dejarlo en la cuenta, y sumar lo apartado; sección `/ahorros` (saldo, movimientos, meter y sacar a la cuenta o para una compra); sin la flecha de Chrome en campos con sugerencias. |
| #40 | 2026-12-03 | Arreglo: el menú **«Más»** se cierra al cambiar de pestaña (y con cualquier navegación o toque fuera del menú). |
| #42 | 2026-12-04 | **Interfaz simplificada**: total con céntimos en pequeño y tres columnas sin céntimos; formularios de ingresos y gastos tras un «+»; cargos del mes solo pendientes (pagados plegados); Ahorros y Te deben en una tarjeta; Plan sin interruptor ni lápiz; Calendario sin totales ni próximos cargos. |
| #44 | 2026-12-04 | **Logo nuevo**: anillo partido en tres tramos (gastos fijos, ahorro y ocio) sobre el mismo degradado azul, en lugar de la línea del pulso. |
| #46 | 2026-12-04 | **Pantalla de carga** al abrir: logo con el anillo girando y «Steady» debajo, hasta que la sesión y los datos están listos. |
| #48 | 2026-12-07 | El número grande del Resumen es **lo que queda del mes** («Queda · mes»): baja con cada gasto y cada cargo pagado; debajo «de X (+Y extra) · Z gastado». |
| #52 | 2026-12-17 | **Pantalla completa en iPhone**: `manifest.webmanifest` (`display: standalone`) y meta de app web de Apple; al añadirla a la pantalla de inicio se abre sin barras de Safari. |
| #54 | 2026-12-17 | Sin barra de estado translúcida: iOS 26 ya no desenfoca la cabecera de la app de pantalla de inicio. |

## Comandos

```bash
npm start              # ng serve en http://localhost:4200 (lee `.env` si existe)
npm test               # Vitest (ng test)
npx ng test --watch=false
npm run build          # build de producción en dist/steady
npm run env            # regenera src/environments/runtime-env.ts (lo hacen start/build/test)
```

## Despliegue y configuración

- Vercel (proyecto `luu52/steady`): cada rama tiene preview; `vercel.json` fija `npm run build`, el proxy `/sb/*` → Supabase y el rewrite SPA.
- **El navegador nunca habla con supabase.co** en Vercel: usa `https://<dominio>/sb` (`useProxy`, activo con `VERCEL=1`). Motivo: en algunas redes españolas / Safari con Relay privado supabase.co no conecta. Si cambia el proyecto de Supabase, cambiar también el destino en `vercel.json`.
- Variables (Production **y** Preview): `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (claves públicas). Se leen en el build con `scripts/set-env.mjs`; sin ellas la app arranca en **modo local** (sin cuentas). Tras cambiarlas hay que redesplegar.
- Supabase: proyecto `nvhtyxqzlbafetvaooma`. Esquema en `supabase/migrations/`. Guía paso a paso (Google OAuth, Redirect URLs, Vercel) en `docs/supabase.md`.
- **Google**: botón oficial de Google Identity Services (invisible, encima de nuestro botón) → ID token con nonce → `signInWithIdToken`. Cada dominio desde el que se entra debe estar en Google Cloud → Clients → *Authorized JavaScript origins* (producción, preview de la rama, `http://localhost`, `http://localhost:4200`); si no, error `origin_mismatch`. ID de cliente (público) en `supabase.client.ts` o `GOOGLE_CLIENT_ID`.
- Si el script de Google no carga, se usa la redirección clásica: entonces cada dominio debe estar también en Supabase → URL Configuration → *Redirect URLs*.
- Enlaces de correo: la app valida `?token_hash=&type=` (plantilla de Supabase descrita en `docs/supabase.md`).
- La consola del navegador dice al arrancar si la app está en modo cuentas o local (`Steady: …`).

## Estructura

```
src/app/
  core/
    models/finance.models.ts        # Tipos del dominio (SteadyData y compañía)
    persistence/
      finance-repository.ts         # Contrato abstracto (async) de persistencia
      local-storage.repository.ts   # Modo local (clave `steady.data`)
      supabase.repository.ts        # Una fila por usuario en `steady_data`, escrituras agrupadas (600 ms)
      default-data.ts               # Datos iniciales + normalización/migraciones
    auth/
      supabase.client.ts            # Token SUPABASE (cliente o null), `supabaseConfigured`, URL vía /sb, GOOGLE_CLIENT_ID
      google-identity.ts            # Carga Google Identity Services y pinta su botón (nonce SHA-256)
      auth.service.ts               # Sesión como signals, Google / correo, nombre y foto
      session.service.ts            # Carga datos al entrar, vacía la app al salir
      auth.guards.ts                # authGuard / guestGuard
      return-url.ts                 # Sección a la que volver tras entrar (sessionStorage)
    state/finance.store.ts          # FinanceStore: única fuente de verdad
    services/
      clock.service.ts              # signal `today`, se refresca a medianoche y al volver a la pestaña
      theme.service.ts              # Tema sistema/claro/oscuro (clave `steady.theme`)
      notification.service.ts       # Notificaciones nativas (clave `steady.notified`)
    utils/                          # date.utils, money, id, url, stats.utils (estadísticas y previsión; funciones puras)
  features/
    dashboard/                      # Resumen: sueldo y día de cobro, cubos, ingresos del mes, cargos del mes (check + cuenta atrás), gastos del mes, Nuevo mes
    history/                        # /historial: meses cerrados (ahorro, ocio, cargos pagados)
    plan/                           # Gastos fijos (CRUD), ahorro % / €, recordatorios
    calendar/                       # Cuadrícula mensual con etiquetas por cargo y gasto puntual
    debts/                          # /me-deben: lo que me deben, cobros parciales, cobradas
    purchases/                      # /compras: futuras compras, marcar comprada (opcional: restar del ocio)
    stats/                          # /estadisticas: Mes, Año y Previsión (gráficas propias en CSS)
    savings/                        # /ahorros: cuenta de ahorros (saldo, movimientos, meter / sacar)
    auth/                           # /entrar: Google o correo (entrar / crear cuenta)
    profile/                        # /perfil: foto, nombre, cuenta, tema, cerrar sesión
    legal/                          # /privacidad y /condiciones (responsable y contacto en legal.config.ts)
  shared/
    pipes/                          # money, monthLabel, shortDate
    ui/                             # alert-list, labels, fade-overflow (desvanece texto que no cabe), swipe-row (deslizar para borrar)
```

Rutas (lazy): `/entrar` (sin sesión), `/privacidad` y `/condiciones` (públicas, con o sin sesión) y, protegidas con `authGuard`, `/` Resumen, `/plan`, `/calendario`, `/ahorros`, `/me-deben`, `/compras`, `/estadisticas` (`?vista=mes|ano|prevision`), `/historial` (fuera de la barra; se entra desde «Meses anteriores» en el Resumen), `/perfil`.

## Modelo de datos (resumen)

- Importes en **céntimos** (enteros). Fechas como texto local `YYYY-MM-DD`; meses como `YYYY-MM`.
- `SteadyData` (con `schemaVersion: 1`): `salaryCents`, `salaryDay` (1-31 o `null` = mes natural), `fixedExpenses[]`, `savings`, `settings`, `currentMonth`, `history[]`, `receivables[]`, `purchases[]`, `savingsMovements[]`. `settings.setAsideToSavings` recuerda si al cerrar el mes se suma lo apartado.
- `FixedExpense`: `name`, `amountCents`, `chargeDay` (1-31, se ajusta al último día en meses cortos), `periodicity` (`monthly` | `quarterly` | `yearly`), `anchorMonth` (mes de referencia para trimestral/anual), `active`, `reminderDays` (0/1/3/7 o `null` = por defecto), `color` (`ExpenseColor`, 9 opciones; por defecto `sand`).
- `SavingsRule`: `mode` (`percent` | `amount`) y ambos valores guardados; se muestra la equivalencia del otro modo.
- `MonthState`: `period` (mes con el que se nombra el periodo de cobro), `salaryReceivedOn` (solo se rellena al cerrar el mes antes de tiempo: el sueldo llegó ese día; si no, `null`), `incomes[]` (`ExtraIncome`: `source` = de dónde viene, `amountCents`, `date`), `leisure[]` (gastos puntuales del mes, `LeisureExpense` con `category`: `SpendCategory`, 8 opciones; sin categoría = `leisure`) y `paidCharges[]` (claves `${expenseId}@${fecha}` de los cargos del mes marcados como pagados; ver `chargeKey`).
- `Receivable` (me deben): `person`, `concept`, `amountCents`, `date`, `dueDate` (o `null`) y `payments[]` (`amountCents`, `date`). Lo pendiente y si está saldada se calculan; no se reinicia con "Nuevo mes".
- `PlannedPurchase` (compras): `name`, `priceCents`, `url` (solo http/https, o `null`), `note`, `priority` (`high` | `normal` | `low`), `addedOn`, `purchasedOn` (o `null`) y `leisureId` (gasto de ocio creado al comprarla, para deshacerlo).
- `SavingsMovement` (cuenta de ahorros): `kind` (`leftover` sobrante del mes | `setAside` apartado del mes | `manual`), `amountCents` con signo (negativo = sacar), `date`, `note`, `period` (mes cerrado del que viene), `use` al sacar (`account` | `purchase`), `incomeId` (ingreso «De ahorros» creado en el mes abierto) y `purchaseId` (compra marcada), para deshacerlos al borrar. El saldo es la suma (nunca se guarda).
- `MonthSnapshot`: foto de un mes cerrado que guarda "Nuevo mes" en `history`, con `first`/`last` (rango del periodo), `salaryReceivedOn`, `incomes[]`, `extraIncomeCents` (todo `null`/vacío en meses cerrados antes de #22) y `charges[]` (copia de cada cargo: nombre, importe, fecha y `paid`, para que el historial no cambie si luego se edita o borra el gasto). Meses cerrados antes de #16 traen `charges: []`.

## Decisiones clave

- **Cálculos derivados nunca se guardan**: balances, cuenta atrás y alertas son `computed` en `FinanceStore`.
- **Gastos fijos del mes = cargos que caen en ese mes** (un anual solo cuenta el mes en que se cobra). La provisión mensual de anuales llegará como extra.
- **Persistencia intercambiable**: el store solo conoce `FinanceRepository`; `app.config.ts` elige Supabase o localStorage según haya configuración. `SessionService.start()` (en `provideAppInitializer`) recupera la sesión y carga los datos antes de pintar.
- **Cuentas obligatorias** con Supabase configurado (sin modo invitado). Datos en `steady_data` (`user_id` + `data jsonb`) con RLS por `auth.uid()`; el formato es el mismo `SteadyData` y se valida con `normalizeData`.
- **Si la carga falla no se guarda nada** (banner con "Reintentar"), para no pisar datos buenos con los de por defecto.
- **Migración**: en el primer acceso sin fila en la nube se suben los datos del navegador y luego se borran de él.
- **Perfil**: el nombre se guarda en `user_metadata.display_name` (solo para mostrar, nunca para permisos); foto y nombre de Google se leen también de las identidades vinculadas.
- **Nuevo mes**: guarda una foto en `history`, reinicia gastos, ingresos extra y pagos, y mantiene plantilla, sueldo y ahorro. El Resumen lo sugiere con un banner al llegar el día de cobro y desde 3 días antes («¿Ya has cobrado?»). Cerrar antes de tiempo pasa al mes siguiente y marca el sueldo como cobrado ese día.
- **Mes de cobro a cobro** (pedido por Lu: quien cobra a final de mes no cuadra con el cierre el día 1): `periodRange(period, payday)` va del día de cobro de ese mes al día anterior al cobro siguiente, y el periodo se llama como el mes en que se cobra (cobro el 20 dic → «diciembre» = 20 dic–19 ene). Días 29-31 se ajustan a meses cortos. Sin día de cobro = mes natural. Si el sueldo llegó hasta 10 días antes, el periodo empieza ese día. Al elegir el día de cobro (`setSalaryDay`), si no hay meses cerrados o el mes abierto quedó en el futuro, el mes abierto pasa a ser el que está en curso (nunca uno ya cerrado): una cuenta nueva no debe cerrar un mes que no apuntó. Los cargos del mes son los que caen en el rango (`chargesInRange`).
- **Ingresos extra**: tarjeta justo debajo del sueldo (Lu la quiere la primera), con origen (sugiere los ya usados), importe y fecha. Sin check de «sueldo cobrado» (Lu: trabajo doble, el sueldo ya se escribe arriba); el sueldo cuenta desde el día de cobro. Los extra suman a lo que queda para el ocio; el % de ahorro se calcula solo sobre el sueldo.
- **Lo que queda del mes** (PR #48, pedido por Lu: quería que el número bajara al gastar, antes era el total fijo): el número grande del Resumen es «Queda · mes» = ingresos (sueldo + extras) − cargos fijos **marcados como pagados** − gastos del mes (`remainingCents`, `spentCents`), con céntimos en pequeño. Los fijos restan al pagarse (se parece al saldo real de la cuenta); el ahorro no resta (sigue en la cuenta hasta cerrar el mes). Debajo, «de X (+Y extra) · Z gastado» sin céntimos. Al tocarlo se edita el sueldo y el día de cobro. «Ocio restante» se mantiene como columna (lo que se puede gastar sin tocar fijos pendientes ni ahorro). Bajo la barra (que marca en tenue lo ya gastado del ocio), tres columnas sin céntimos: «Gastos fijos» (no «Fijos»), «Ahorro» y «Ocio restante».
- **Simplificación** (PR #42, Lu veía demasiados números): formularios de Ingresos extra y Gastos del mes cerrados tras un «+» en la cabecera; de los gastos se ven los 3 últimos y «Ver los N» (el resumen por categoría con colores se queda, Lu lo quiere). Ahorros y Te deben, dos filas en una misma tarjeta, sin detalle.
- **Fechas**: los campos de fecha usan `.date-field` (styles.css): texto `dd/mm/aaaa` (pipe `dmy`) con el input nativo invisible encima, que abre el calendario del sistema tocando en cualquier parte. Las fechas de las listas siguen como «mar, 1 dic» (`shortDate`), decidido con Lu.
- **Día de cobro**: se elige al editar el sueldo, en la misma fila que el importe, con el selector de fecha nativo (calendario del iPhone) que cubre toda la fila; se usa el día de la fecha elegida. Lu rechazó el `<select>` y la cuadrícula de días.
- **Recordatorios**: banners discretos dentro de la app (descartables) + notificaciones nativas opcionales con permiso explícito. Solo avisan con la app abierta (avisos con la app cerrada requerirían push + servidor).
- **Logo**: anillo partido en tres tramos con hueco entre ellos (blanco, azul suave `#8fb3db` y blanco al 32 %; gastos fijos, ahorro y ocio) sobre el degradado azul `#3d72aa`→`#1d406b`. Lo eligió Lu el 2026-12-04 (antes fue el «pulso que se calma», que dejó de gustarle; conserva el degradado). Nada de dorado. Se regenera con `NODE_PATH=$(npm root -g) node scripts/make-icons.mjs` (`favicon.svg`, `apple-touch-icon.png` y PNG temporales para `favicon.ico`). La cabecera y `/entrar` usan `favicon.svg` como marca.
- **Paleta** (Lu: tonos azulados, blancos y negros; ya no verde ni dorado): acento y ahorro `#2d5f93` (oscuro `#8fb8e6`), gastos fijos gris oscuro `#3a4350` (oscuro `#a7b0bc`), ocio azul claro `#8bb0d9` (oscuro `#4e79a8`), fondos neutros fríos. Los colores elegibles de cada gasto (`.c-<color>`) no cambian.
- **Tema**: tokens CSS en `:root`, oscuro por `prefers-color-scheme` o forzado con `[data-theme]`. Es preferencia del dispositivo (no viaja a Supabase), se cambia en la cabecera o en Perfil.
- **Entrada de importes** en formato español (`12,50`, `1.200`) con `parseEuroInput`.
- **Me deben**: apunte aparte, lo cobrado no cambia sueldo ni ocio. En el Resumen solo aparece una línea si hay algo pendiente. Datos antiguos sin `receivables` se completan en `normalizeData` (cambio aditivo, `schemaVersion` sigue en 1).
- **Compras**: lista aparte; no toca los cubos salvo que al marcarla como comprada se elija "Restar del ocio" (crea un gasto de ocio con su precio; "volver a la lista" lo quita). Orden: prioridad y luego antigüedad. No aparece en el Resumen.
- **Navegación**: Resumen, Plan, Calendario y **«Más»** (idea de Lu, para menos ruido): «Más» abre un menú flotante con Ahorros, Estadísticas, Compras y Me deben (en móvil, abajo a la derecha encima del botón, como pidió Lu; en escritorio, desplegable bajo el botón; se cierra al elegir, al navegar, tocando fuera (también otra pestaña de la barra o la cabecera, que quedan por encima del fondo; por eso hay un `pointerdown` en el documento) o con Escape; «Más» se marca activo en esas secciones). Arriba en escritorio; en móvil (≤600px) barra fija inferior con icono y nombre (respeta `env(safe-area-inset-*)`; Lu usa iPhone, probar siempre pensando en Safari), y la cabecera solo con marca, tema y perfil (arriba a la derecha, como quiere Lu). Cada sección en su propia pestaña: Lu no quiere agrupar secciones que no están relacionadas.
- **Gastos del mes** (antes «Ocio del mes»): cualquier gasto no fijo, con categoría (Ocio, Comida, Casa, Transporte, Salud, Regalos, Compras, Otros; color fijo por categoría en `labels.ts`) y fecha dentro del mes abierto. Se restan del ocio; el cubo sigue llamándose «Ocio restante» (Lu no quiere «Disponible»). Se guardan en `currentMonth.leisure` por compatibilidad. Las compras restadas del ocio entran como «Compras».
- **Cargos del mes**: una sola tarjeta (Lu pidió fusionar «Próximos cargos» y «Pagos del mes»): solo los pendientes, con check, pastilla de cuenta atrás y fecha (Lu quiere la pastilla, «Hace N días» si se pasó sin marcar); «Quedan X» en la cabecera; los pagados, plegados en «Ver N pagados» (con todo pagado se ven todos). Sin barra de progreso ni «Después» (lo del mes siguiente, en el Calendario).
- **Pagos del mes**: solo se marcan cargos del mes abierto. Un cargo pagado por adelantado deja de avisar y la cuenta atrás pasa al siguiente.
- **Plan**: tocar la fila de un gasto fijo abre su edición (sin lápiz); activar o pausar se hace dentro del formulario («Activo»), no con un interruptor en cada fila.
- **Estadísticas**: «ahorro» = ingresos − fijos − gastos del mes (lo apartado + lo que sobró del ocio). El ritmo de la previsión es la media de los últimos 6 meses cerrados (sin meses cerrados, el plan de ahorro). Previsión a 12 meses desde el mes abierto y a fin de año (lo cerrado ese año + meses que quedan al ritmo). Gráficas en CSS con los colores de los cubos; el mes en curso, rayado. Cifras grandes sin céntimos (`money: 'round'`).
- **Ahorros** (pedido por Lu): al cerrar el mes (`CloseMonth`, en línea donde se pulsó «Nuevo mes») pregunta qué hacer con lo que sobró del ocio: **Pasar a ahorros** (todo o una parte) o **Dejarlo en la cuenta** (no pasa nada, no se suma al mes nuevo). Hay que elegir para poder cerrar. Interruptor para sumar también lo apartado (activado por defecto; se recuerda). `/ahorros` va en «Más» (primero): saldo, «+X este año» (lo pasado al cerrar meses), movimientos con punto de color (apartado = ahorro, sobrante = ocio). **Sacar** pide para qué (Lu): «A la cuenta» crea un ingreso extra «De ahorros» en el mes abierto (suma al ocio; no se sugiere como origen) y «Comprar algo» no toca el mes y puede marcar una compra pendiente de la lista. Borrar un movimiento deshace el ingreso o la compra. En el Resumen, línea «Ahorros» con el saldo (si hay movimientos); en el historial, «Pasado a ahorros» por mes.
- **Sugerencias** (`<datalist>`): sin la flecha que añade Chrome (`input[list]::-webkit-calendar-picker-indicator`), Lu no la quiere.
- **Historial**: página aparte enlazada desde el Resumen, no en la barra (ya hay cinco secciones). Muestra el ahorro apartado total y cada mes desplegable.
- **Calendario**: Lu quiere ver ahí **todos** los gastos: cargos fijos y gastos puntuales (estos con el color de su categoría; se buscan por fecha en el mes abierto y en el historial, porque un mes de cobro cruza dos meses naturales). También los ingresos: sueldo el día de cobro (previsto, solo con borde, hasta que llega) e ingresos extra, en el color de acento con «+». En cada día, etiquetas con el nombre del cargo en su color (máx. 2; si hay más, la primera y «+N»); los pagados conservan su color y no llevan marca (Lu no quiere gris ni ✓); el detalle del día dice «Pagado». Decidido con Lu: todas las etiquetas del mismo tamaño, sin puntos suspensivos ni dos líneas; si no cabe, el final se desvanece (`FadeOverflow` + `mask-image`). En móvil, sin mayúsculas. Sin totales en la cabecera ni lista de «Próximos cargos» (desde #42).
- **Colores**: clases globales `.c-<color>` que fijan `--c` (con variante oscura) en `styles.css`.
- **Móvil**: 8px de margen lateral y tarjetas con 16px de relleno.
- **Pantalla de carga** (pedida por Lu): vive en `src/index.html` (HTML y CSS en línea, sale antes de que cargue Angular) con el logo, el anillo girando despacio y «Steady» en gris. Un script en el `<head>` aplica `steady.theme` antes de pintar (fondo claro u oscuro correcto). `App` la desvanece con `afterNextRender` (el inicializador ya cargó sesión y datos). Sin animación con «Reducir movimiento». Lu prefiere esperar con la pantalla de carga antes que abrir con datos guardados y que cambien de golpe: no hacer caché local de los datos para arrancar antes. Lo que tarda son dos viajes a Supabase seguidos (sesión y datos).
- **App web en iPhone** (PR #52): `public/manifest.webmanifest` con `display: standalone` + `apple-mobile-web-app-capable`. **Sin** `apple-mobile-web-app-status-bar-style` (PR #54): con `black-translucent` la página va bajo la hora e iOS 26 le pone su desenfoque de borde, que tapaba la cabecera. Sin la etiqueta, la app empieza bajo la barra de estado y WebKit la pinta del color de la cabecera (que debe seguir fija, opaca, a todo el ancho y sin `backdrop-filter` en móvil). La etiqueta se guarda al añadir el icono: tras cambiarla hay que volver a añadirla. Antes no había manifest y solo se abría a pantalla completa si el interruptor «Abrir como app web» de iOS 26 quedaba activado. Si se ve con barras de Safari: borrar el icono y volver a añadirla con ese interruptor activado.
- Confirmaciones en línea (sin `confirm()` ni popups).
- **Scroll**: sin barras visibles en toda la app (pedido por Lu): `scrollbar-width: none` y `::-webkit-scrollbar` en `styles.css`.
- **Borrar**: siempre deslizando la fila a la izquierda (estilo iOS, pedido por Lu) con `<li appSwipeRow (swipeDelete)="…" [deleteLabel]="…">`; nada de X ni «Eliminar / No». Una fila abierta a la vez; tocar fuera la cierra sin pulsar nada; `swipeDisabled` mientras se edita. Con ratón se arrastra; con teclado, Tab hasta la papelera. Hueco de 16 px entre el contenido y la papelera (pedido por Lu). Las X de los banners de aviso se quedan (descartan, no borran).
- **Textos legales**: privacidad y condiciones en español, cortos y fieles a lo que hace la app. Si cambia qué datos se guardan o los proveedores (Supabase, Vercel, Google), actualizar `/privacidad` y la fecha en `legal.config.ts`. El borrado de cuenta se pide por correo hasta que exista un botón.
- Producción: `https://steady-vert-chi.vercel.app` (URLs de privacidad y condiciones registradas en Google Auth Platform → Branding).

## Roadmap

Hecho:
- [x] Base (PR #1, mergeado el 2026-11-30): sueldo, gastos fijos con día/periodicidad, ahorro % / €, ocio, próximos cargos con cuenta atrás, calendario mensual, recordatorios, alertas de exceso, Nuevo mes, modo oscuro, persistencia local.
- [x] Cuentas (PR #4, mergeado el 2026-11-30): Supabase Auth con Google y correo, datos por usuario con RLS, migración desde localStorage, perfil y cerrar sesión.
- [x] Privacidad y condiciones (PR #6, mergeado el 2026-11-30).
- [x] Google en Safari/iPhone y redes que bloquean supabase.co (PR #8, mergeado el 2026-11-30).
- [x] Me deben (PR #10, mergeado el 2026-11-30): apuntar dinero que otros deben, cobros parciales, fecha límite.
- [x] Futuras compras (PR #12, mergeado el 2026-11-30): lista con precio y enlace, cabe en el ocio, marcar comprada; navegación inferior en móvil.
- [x] Marcar pagados + historial de meses (PR #16, mergeado el 2026-12-01), con calendario por nombres y color por gasto fijo.
- [x] Gastos puntuales con categoría y tarjeta única de cargos (PR #18, mergeado el 2026-12-01).
- [x] Gastos puntuales en el calendario (PR #20, mergeado el 2026-12-01).
- [x] Día de cobro e ingresos extra (PR #22, mergeado el 2026-12-01).
- [x] Total del mes, sin check de sueldo y fechas día/mes/año (PR #24, mergeado el 2026-12-01).
- [x] Día de cobro en cuentas nuevas sin pedir cierre (PR #26, mergeado el 2026-12-01).
- [x] Logo y paleta azul, blanca y negra (PR #28, mergeado el 2026-12-01).
- [x] Deslizar para borrar (PR #30, mergeado el 2026-12-01).
- [x] Sin barras de scroll (PR #32, mergeado el 2026-12-02).
- [x] Estadísticas, previsión de ahorro y menú «Más» (PR #34, mergeado el 2026-12-02).
- [x] Sobrante del mes a ahorros y cuenta de ahorros (PR #38, mergeado el 2026-12-03).
- [x] Interfaz simplificada (PR #42, mergeado el 2026-12-04).
- [x] Logo del anillo de tres tramos (PR #44, mergeado el 2026-12-04).
- [x] Pantalla de carga al abrir (PR #46, mergeado el 2026-12-04).
- [x] Número grande = lo que queda del mes (PR #48, mergeado el 2026-12-07).
- [x] Abrir a pantalla completa en iPhone (PR #52 y #54, mergeados el 2026-12-17).

Siguiente (elegido por Lu):
- [ ] Provisión de gastos anuales/trimestrales (apartar la parte mensual).
- [ ] Exportar / importar JSON (validar con `normalizeData`).
- [ ] Cuenta: recuperar / cambiar contraseña y borrar cuenta.
- [ ] (Propuesto) Apuntar también lo que debo yo, en la misma sección.
