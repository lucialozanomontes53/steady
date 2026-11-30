/**
 * Ruta a la que volver tras iniciar sesión. Se guarda en sessionStorage porque con
 * Google la app se recarga entera al volver.
 */
const KEY = 'steady.returnUrl';

export function rememberReturnUrl(url: string): void {
  try {
    if (isSafe(url)) sessionStorage.setItem(KEY, url);
  } catch {
    // Almacenamiento bloqueado: se volverá al Resumen.
  }
}

/** Devuelve la ruta guardada (o el Resumen) y la olvida. */
export function takeReturnUrl(): string {
  try {
    const url = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return url && isSafe(url) ? url : '/';
  } catch {
    return '/';
  }
}

/** Solo rutas internas de la app, nunca otra web ni la propia pantalla de acceso. */
function isSafe(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/entrar');
}
