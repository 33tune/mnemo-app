/** Explorar › Stickers (2026-11-28). */
import type { PostAuthor } from "@/lib/wall";

export type StickerTab = "para" | "nuevos" | "reposteados" | "vistos";
export const STICKER_TABS: { id: StickerTab; label: string }[] = [
  { id: "para", label: "Para vos" },
  { id: "nuevos", label: "Nuevos" },
  { id: "reposteados", label: "Más reposteados" },
  { id: "vistos", label: "Más vistos" },
];
export interface StickerItem {
  ownerId: string; ownerHandle: string; owner?: PostAuthor; key: string; src: string;
  reposts: number; likes: number; views: number; fresh: boolean;
}
/** A page that repeats nothing already shown (Para vos draws again on each page). */
export function mergeStickers(prev: StickerItem[], next: StickerItem[]): StickerItem[] {
  const seen = new Set(prev.map(s => `${s.ownerId}:${s.key}`));
  return [...prev, ...next.filter(s => { const k = `${s.ownerId}:${s.key}`; if (seen.has(k)) return false; seen.add(k); return true; })];
}
