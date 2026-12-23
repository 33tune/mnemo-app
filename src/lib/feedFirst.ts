/**
 * Prueba A/B «primero el Feed» (2026-12-23). Mitad de las cuentas nuevas ("feed"): al terminar la card pasan al Feed y
 * los planes salen recién al volver de ahí. La otra mitad ("control"): todo como estaba.
 *
 * El grupo sale del id de la cuenta (último dígito par = "feed"): es fijo, igual en cualquier navegador, y la base lo
 * calcula sola, sin tabla ni evento nuevo. En SQL (docs/experimentos/primero-el-feed.sql):
 *   right(user_id::text, 1) in ('0','2','4','6','8','a','c','e')
 */

/** Solo cuentas creadas desde acá. null = prueba apagada (todas ven el flujo de siempre). */
export const FEED_FIRST_FROM: string | null = "2026-12-23T00:00:00Z";

export type FeedFirstArm = "feed" | "control" | null;

/** El grupo de una cuenta; null = fuera de la prueba (cuenta anterior, sin datos o prueba apagada). */
export function feedFirstArm(userId: string | null | undefined, createdAt: string | null | undefined, from: string | null = FEED_FIRST_FROM): FeedFirstArm {
  if (!from || !userId || !createdAt) return null;
  const at = Date.parse(createdAt);
  if (!Number.isFinite(at) || at < Date.parse(from)) return null;
  const digit = parseInt(userId.slice(-1), 16);
  if (Number.isNaN(digit)) return null;
  return digit % 2 === 0 ? "feed" : "control";
}

/**
 * ¿Los planes automáticos esperan? Solo en el grupo "feed": mientras el Feed está en pantalla y hasta que lo haya visto
 * una vez. Si quedaron pendientes de una visita anterior ya no esperan (nadie se queda sin verlos).
 */
export function plansWait(o: { arm: FeedFirstArm; feedSeen: boolean; feedOnScreen: boolean; dueAtLoad: boolean }): boolean {
  if (o.arm !== "feed") return false;
  return o.feedOnScreen || (!o.feedSeen && !o.dueAtLoad);
}

/** Celular: con foto, nombre y estilo la card ya se puede mostrar (las redes no frenan el paso al Feed). */
export function feedPillDue(o: { arm: FeedFirstArm; feedSeen: boolean; steps: readonly { id: string; done: boolean }[] }): boolean {
  if (o.arm !== "feed" || o.feedSeen) return false;
  const need = o.steps.filter(s => s.id !== "links");
  return need.length > 0 && need.every(s => s.done);
}

const seenKey = (userId: string) => `ml_feed_first_seen:${userId}`;
export function feedFirstSeen(userId: string): boolean { try { return !!localStorage.getItem(seenKey(userId)); } catch { return true; } }
export function markFeedFirstSeen(userId: string) { try { localStorage.setItem(seenKey(userId), "1"); } catch { /* storage blocked */ } }
