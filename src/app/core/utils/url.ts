/**
 * Limpia un enlace escrito por el usuario. Añade `https://` si falta y solo acepta
 * http/https (así nunca se guarda un `javascript:` ni similares).
 * Devuelve `null` si está vacío o no es un enlace válido.
 */
export function normalizeUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Nombre corto de la tienda para mostrar: "amazon.es", "zara.com". */
export function urlLabel(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return href;
  }
}
