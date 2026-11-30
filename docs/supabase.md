# Cuentas con Supabase: configuración

Steady usa **Supabase Auth** (Google y correo + contraseña) y guarda los datos de cada
usuario en la tabla `steady_data`, protegida con RLS. Sin estas variables la app sigue
funcionando como antes: sin cuentas y con los datos en el navegador.

## 1. Proyecto de Supabase

1. En [supabase.com](https://supabase.com/dashboard) → **New project** (región en Europa, p. ej. Frankfurt).
2. **SQL Editor** → pega el contenido de `supabase/migrations/20261130120000_steady_data.sql` → **Run**.
3. **Authentication → URL Configuration**
   - _Site URL_: la URL de producción de Vercel (p. ej. `https://steady-xxx.vercel.app`).
   - _Redirect URLs_ (añadir las tres):
     - `https://steady-xxx.vercel.app/**`
     - `https://*-luu52.vercel.app/**` (previews de cada rama)
     - `http://localhost:4200/**`
4. **Authentication → Sign In / Providers → Email**: activado y con _Confirm email_
   (por defecto). El correo de Supabase tiene un límite bajo de envíos por hora; para uso
   personal basta, y más adelante se puede poner un SMTP propio.

## 2. Google

1. [Google Cloud Console](https://console.cloud.google.com/) → crea un proyecto (p. ej. "Steady").
2. **Google Auth Platform → Branding**: nombre de la app y tu correo. **Audience**: _External_;
   mientras esté en _Testing_, añade tu correo como usuario de prueba (o publícala).
3. **Clients → Create client → Web application**
   - _Authorized JavaScript origins_: la URL de producción de Vercel.
   - _Authorized redirect URIs_: la _Callback URL_ que muestra Supabase en
     **Authentication → Sign In / Providers → Google** (`https://<ref>.supabase.co/auth/v1/callback`).
4. Copia _Client ID_ y _Client secret_ y pégalos en ese mismo panel de Google en Supabase → **Save**.
   El secret solo vive en Supabase: no va en el código, ni en Vercel, ni en ningún chat.

## 3. Variables en Vercel

**Settings → Environment Variables** (Production y Preview):

| Variable                   | Dónde está en Supabase                                               |
| -------------------------- | -------------------------------------------------------------------- |
| `SUPABASE_URL`             | Project Settings → API → Project URL                                 |
| `SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → _Publishable key_ (`sb_publishable_…`) |

Si tu proyecto solo muestra la clave `anon` antigua, usa `SUPABASE_ANON_KEY`. **Nunca** la
_secret_ ni la `service_role`. Después, **Redeploy**.

Para probar en local: copia `.env.example` a `.env`, rellénalo y `npm start`.

## Cómo funciona

- `scripts/set-env.mjs` (se ejecuta antes de `start`, `build` y `test`) genera
  `src/environments/runtime-env.ts` con esas dos claves públicas.
- `AuthService` expone la sesión como signals; `SessionService` carga los datos del
  usuario al entrar y vacía la app al salir.
- `SupabaseFinanceRepository` lee/escribe una fila por usuario, agrupando cambios
  seguidos (600 ms). Si la lectura falla no se guarda nada, para no pisar datos.
- **Migración**: la primera vez que entras, si no tienes datos en la nube y sí en este
  navegador, se suben y se borran del navegador.

## Redes que bloquean supabase.co (Safari en iPhone, algunas operadoras)

En algunas redes (bloqueos de IPs de Cloudflare en España) o con el Relay privado de
iCloud, el navegador no consigue conectar con `*.supabase.co`. Para que no haga falta:

- **API por el propio dominio**: en Vercel, `vercel.json` reenvía `/sb/*` a Supabase y la
  app usa `https://<dominio>/sb` como URL (se activa sola en Vercel; en local, con
  `SUPABASE_PROXY=1`). La sesión se guarda con la misma clave que antes.
- **Google sin redirección**: el botón oficial de Google (Google Identity Services) da un
  *ID token* en la propia página y Supabase lo valida con `signInWithIdToken`. Si el script
  de Google no carga, se vuelve al acceso por redirección.
  - En Google Cloud → Clients → tu cliente web → **Authorized JavaScript origins**:
    `https://steady-vert-chi.vercel.app`, el dominio de las previews que uses,
    `http://localhost` y `http://localhost:4200`.
  - El ID de cliente (público) está en `supabase.client.ts`; se puede cambiar con `GOOGLE_CLIENT_ID`.
- **Enlaces de los correos** (opcional): en Supabase → Authentication → Emails → *Confirm signup*,
  cambia `{{ .ConfirmationURL }}` por
  `{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=email`. La app valida el enlace sin pasar por supabase.co.
