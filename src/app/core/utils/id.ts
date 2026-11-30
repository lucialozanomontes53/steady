/** Identificador único corto. `crypto.randomUUID` está en todos los navegadores actuales. */
export function newId(): string {
  return crypto.randomUUID();
}
