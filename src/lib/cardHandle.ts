/**
 * El @ que muestra la card es siempre el de la cuenta (2026-12-24). La card guarda una copia de cuando se creó; al
 * cambiar el @ esa copia quedaba vieja. Se corrige al dibujar, sin escribir en la sala. Vacío = sin @, se respeta.
 */
export function withAccountHandle<T extends { handle?: string }>(cards: T[], accountHandle: string): T[] {
  const h = (accountHandle || "").replace(/^@/, "");
  if (!h || !cards.some(c => c.handle && c.handle !== h)) return cards;
  return cards.map(c => (c.handle && c.handle !== h ? { ...c, handle: h } : c));
}
