/** Explorar › Stickers (2026-11-28). */

/** 2026-12-24 (pedido del usuario): la sección está apagada. `true` la vuelve a mostrar; antes hay que aplicar
 * 20261223130000_sticker_list_fast.sql (sin ella, la consulta pasa el límite de 3 s y da error). */
export const STICKERS_ON: boolean = false;
import type { PostAuthor } from "@/lib/wall";

export type StickerTab = "para" | "nuevos" | "reposteados" | "vistos";
export const STICKER_TABS: { id: StickerTab; label: string }[] = [
  { id: "para", label: "Para ti" },
  { id: "nuevos", label: "Nuevos" },
  { id: "reposteados", label: "Más reposteados" },
  { id: "vistos", label: "Más vistos" },
];
export interface StickerItem {
  ownerId: string; ownerHandle: string; owner?: PostAuthor; key: string; src: string;
  reposts: number; likes: number; views: number; fresh: boolean;
}
/** A page that repeats nothing already shown (Para ti draws again on each page). */
export function mergeStickers(prev: StickerItem[], next: StickerItem[]): StickerItem[] {
  const seen = new Set(prev.map(s => `${s.ownerId}:${s.key}`));
  return [...prev, ...next.filter(s => { const k = `${s.ownerId}:${s.key}`; if (seen.has(k)) return false; seen.add(k); return true; })];
}
