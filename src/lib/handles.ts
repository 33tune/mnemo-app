/**
 * Profile names (myland.lol/<handle>): one rule for the landing, the auth page
 * and the server (/auth/callback creates the profile from the name the user
 * claimed — metadata the client controls, so the server checks it again).
 */
export const HANDLE_RE = /^[a-z0-9_-]{3,20}$/;

/** Routes a handle can't take (myland.lol/<handle> would shadow them). */
export const RESERVED_HANDLES = new Set([
  "login", "dashboard", "auth", "api", "admin", "settings", "myland", "browse", "setup", "space", "reset-password", "landing", "crear",
  "pro", "terminos", "privacidad", "reembolsos", "precios", "legal",
  // MyLand OS (Etapa 4b): /social, /social/explorar, /social/salas/:id.
  "social",
  // App instalable (2026-12-09): /app es la página de descarga.
  "app", "descargar",
  // myLand Premium (2026-12-10): /regalo/:code canjea un regalo.
  "regalo", "premium",
  // Insignias e Invitar (2026-12-29): /visita/:handle es el link de invitación.
  "visita",
  // La tienda (2026-12-29; antes /pro, que sigue reservada y lleva acá).
  "store", "tienda",
]);

export function isClaimableHandle(h: string): boolean {
  return HANDLE_RE.test(h) && !RESERVED_HANDLES.has(h) && !h.startsWith("temp_");
}

/** A post-login destination: only a path on this site ("/x", never "//x",
 * "/\x" or anything that is not a path) — no open redirect. */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return /^[\x21-\x7e]*$/.test(next) ? next : fallback;
}

/** A profile link as people type or paste it (2026-12-10: links in bios came with a capital letter, an @, a dot or a
 * space at the end and gave 404): "/Nico", "/@nico", "/nico." and "/nico%20" all lead to "nico". */
export function normalizeHandleParam(raw: string): string {
  let h = raw;
  try { h = decodeURIComponent(raw); } catch { /* keep as is */ }
  return h.trim().replace(/^@+/, "").replace(/[.,;:!?)\]'"\s]+$/, "").toLowerCase();
}
