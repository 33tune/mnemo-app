/**
 * MyLand OS (Etapa 5) — Perfil ajeno: la misma sala que su dueño edita, sin herramientas. Arriba una barra flotante
 * (volver · @usuario con insignia · ♥ · ⋯ · Siguiente card); abajo tu Dock (Inicio vuelve a tu sala) o, sin cuenta,
 * «Haz tu myLand gratis».
 */

/** «Siguiente card»: the card after this one in what Explorar showed you last (its memory, this tab). */
export function nextCardHandle(items: readonly { handle?: string | null }[] | null | undefined, current: string): string | null {
  if (!items?.length) return null;
  const h = current.replace(/^@/, "").toLowerCase();
  const i = items.findIndex(x => (x.handle ?? "").toLowerCase() === h);
  // Not in the list (came from a link): the first one that is not this profile.
  const from = i < 0 ? 0 : i + 1;
  for (let k = from; k < items.length; k++) {
    const n = items[k].handle;
    if (n && n.toLowerCase() !== h) return n;
  }
  return null;
}

/** Your Dock on someone else's profile: what opens here (Explorar / Feed panels) and what takes you to your room. */
export type VisitorDockAction = { panel: "feed" | "explorar" } | { href: string };
export function visitorDockAction(id: string): VisitorDockAction {
  switch (id) {
    case "social": case "feed": return { panel: "feed" };
    case "explorar": case "favoritos": return { panel: "explorar" };
    case "salas": return { href: "/social/salas" };
    case "muro": return { href: "/dashboard?muro=1" };
    case "avisos": return { href: "/dashboard?muro=1&tab=news" };
    case "editar": return { href: "/dashboard?editar=1" };
    default: return { href: "/dashboard" }; // inicio, vos, widgets
  }
}

/** Signed out: «Crear el mío» (register) and «Entrar» (back to this profile after logging in). */
export const signupHref = () => "/login";
export const loginHref = (path: string) => `/login?mode=login&next=${encodeURIComponent(path)}`;
