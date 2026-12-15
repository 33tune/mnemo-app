/**
 * MyLand OS (Etapa 4b) — Rutas de Social: /social, /social/explorar?tab=…. next.config.ts las redirige a tu sala
 * (/dashboard?social=feed|explorar[&tab=…]); al cargar, la sala abre Social en esa vista (y Explorar en ese orden) y
 * saca ?social y ?tab de la barra de direcciones. Las salas de chat se borraron (2026-12-15): ?social=salas abre el Feed.
 */
import { isExploreTab, type ExploreTab } from "./explore";

export type SocialRouteView = "feed" | "explorar";
export interface SocialRoute { view: SocialRouteView; tab?: ExploreTab }

export function socialFromQuery(search: string): SocialRoute | null {
  const sp = new URLSearchParams(search);
  const v = sp.get("social");
  if (v === "salas") return { view: "feed" };
  if (v !== "feed" && v !== "explorar") return null;
  const tab = sp.get("tab");
  return v === "explorar" && isExploreTab(tab) ? { view: v, tab } : { view: v };
}

/** The address without what the route already used. */
export function stripSocialQuery(search: string): string {
  const sp = new URLSearchParams(search);
  if (!sp.has("social")) return search;
  sp.delete("social"); sp.delete("tab"); sp.delete("sala"); sp.delete("k");
  const q = sp.toString();
  return q ? `?${q}` : "";
}

export function socialPath(r: SocialRoute): string {
  if (r.view === "explorar") return r.tab ? `/social/explorar?tab=${r.tab}` : "/social/explorar";
  return "/social";
}
