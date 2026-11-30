// Genera src/environments/runtime-env.ts con la configuración pública de Supabase.
//
// Lee las variables del entorno (Vercel) o de un archivo `.env` local:
//   SUPABASE_URL              https://xxxx.supabase.co
//   SUPABASE_PUBLISHABLE_KEY  sb_publishable_... (o la clave `anon` antigua en SUPABASE_ANON_KEY)
//
// Son claves públicas: acaban en el navegador y la seguridad la ponen las políticas RLS.
// Si faltan, la app funciona como hasta ahora: sin cuentas y con los datos en este navegador.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

// Se aceptan también los nombres que usan otras herramientas (integración de Supabase en
// Vercel, Vite, Next, Angular con prefijo NG_APP_).
const URL_NAMES = [
  'SUPABASE_URL',
  'NG_APP_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'VITE_SUPABASE_URL',
];
const KEY_NAMES = [
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY',
  'SUPABASE_KEY',
  'NG_APP_SUPABASE_PUBLISHABLE_KEY',
  'NG_APP_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
];

/** Primer nombre de la lista que tenga valor. */
function pick(names) {
  const name = names.find((n) => (process.env[n] ?? '').trim());
  return { name, value: name ? process.env[name].trim() : '' };
}

const urlVar = pick(URL_NAMES);
const keyVar = pick(KEY_NAMES);
const url = urlVar.value;
const key = keyVar.value;
// En Vercel, el navegador habla con Supabase a través de /sb en el propio dominio
// (ver vercel.json). Así funciona aunque supabase.co esté bloqueado en la red del usuario.
const useProxy = process.env.VERCEL === '1' || process.env.SUPABASE_PROXY === '1';
// ID de cliente web de Google (público). Vacío = se usa el valor por defecto del código.
const googleClientId = (process.env.GOOGLE_CLIENT_ID ?? '').trim();

mkdirSync('src/environments', { recursive: true });
writeFileSync(
  'src/environments/runtime-env.ts',
  `// Archivo generado por scripts/set-env.mjs. No editar ni subir al repositorio.\n` +
    `export const runtimeEnv = ${JSON.stringify({ supabaseUrl: url, supabaseKey: key, useProxy, googleClientId }, null, 2)} as const;\n`,
);

// Solo nombres y host en el log del build, nunca valores de claves.
if (url && key) {
  console.log(
    `Supabase configurado (${new URL(url).host}) con ${urlVar.name} y ${keyVar.name}` +
      (useProxy ? ', a través de /sb.' : '.'),
  );
} else {
  console.warn(
    `Supabase sin configurar: la app arranca en modo local, sin cuentas. ` +
      `URL: ${urlVar.name ?? 'falta (SUPABASE_URL)'}. ` +
      `Clave: ${keyVar.name ?? 'falta (SUPABASE_PUBLISHABLE_KEY)'}.`,
  );
}
