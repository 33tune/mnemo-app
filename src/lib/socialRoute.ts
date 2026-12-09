/**
 * MyLand OS (Etapa 4b) — Rutas de Social: /social, /social/explorar?tab=…, /social/salas/:id. next.config.ts las
 * redirige a tu sala (/dashboard?social=feed|explorar|salas[&tab=…][&sala=…]); al cargar, la sala abre Social en esa
 * vista (y Explorar en ese orden, la sala de chat con ?sala=) y saca ?social y ?tab de la barra de direcciones.
 */
import { isExploreTab, type ExploreTab } from "./explore";

export type SocialRouteView = "feed" | "explorar" | "salas";
export interface SocialRoute { view: SocialRouteView; tab?: ExploreTab }

export function socialFromQuery(search: string): SocialRoute | null {
  const sp = new URLSearchParams(search);
  const v = sp.get("social");
  if (v !== "feed" && v !== "explorar" && v !== "salas") return null;
  const tab = sp.get("tab");
  return v === "explorar" && isExploreTab(tab) ? { view: v, tab } : { view: v };
}

/** The address without what the route already used (?sala / ?k stay: the chat room reads them). */
export function stripSocialQuery(search: string): string {
  const sp = new URLSearchParams(search);
  if (!sp.has("social")) return search;
  sp.delete("social"); sp.delete("tab");
  const q = sp.toString();
  return q ? `?${q}` : "";
}

export function socialPath(r: SocialRoute & { room?: string }): string {
  if (r.view === "salas") return r.room ? `/social/salas/${r.room}` : "/social/salas";
  if (r.view === "explorar") return r.tab ? `/social/explorar?tab=${r.tab}` : "/social/explorar";
  return "/social";
}
