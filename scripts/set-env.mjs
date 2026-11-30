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

const url = (process.env.SUPABASE_URL ?? '').trim();
const key = (process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? '').trim();

mkdirSync('src/environments', { recursive: true });
writeFileSync(
  'src/environments/runtime-env.ts',
  `// Archivo generado por scripts/set-env.mjs. No editar ni subir al repositorio.\n` +
    `export const runtimeEnv = ${JSON.stringify({ supabaseUrl: url, supabaseKey: key }, null, 2)} as const;\n`,
);

console.log(
  url && key
    ? `Supabase configurado (${new URL(url).host}).`
    : 'Supabase sin configurar: la app arranca en modo local, sin cuentas.',
);
