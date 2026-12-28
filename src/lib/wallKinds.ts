/**
 * Cómo se ve un muro en grande (2026-12-28): whoever owns it says what it is — Fotos, Blog, Charlas or De todo — and that decides how its
 * posts are laid out. The four filters (Fotos · Textos · Charlas · Reposts) work on any of them. Pure (tests).
 */
import type { WallPost } from "./wall";

export type WallKind = "fotos" | "blog" | "charlas" | "todo";
export type WallChip = "fotos" | "textos" | "charlas" | "reposts";
export type WallLayout = "photos" | "blog" | "talk" | "grid";
export const WALL_KINDS: { id: WallKind; label: string }[] = [{ id: "fotos", label: "Fotos" }, { id: "blog", label: "Blog" }, { id: "charlas", label: "Charlas" }, { id: "todo", label: "De todo" }];
export const WALL_CHIPS: { id: WallChip; label: string }[] = [{ id: "fotos", label: "Fotos" }, { id: "textos", label: "Textos" }, { id: "charlas", label: "Charlas" }, { id: "reposts", label: "Reposts" }];

type P = Pick<WallPost, "attach" | "repost" | "replies" | "title" | "body">;
const hasPhoto = (p: P) => p.attach?.kind === "image" && !p.attach.gone;
export const chipShows = (chip: WallChip | null, p: P): boolean =>
  chip === "fotos" ? hasPhoto(p) : chip === "textos" ? !p.attach : chip === "charlas" ? p.replies > 0 : chip === "reposts" ? !!p.repost : true;

export const cleanKind = (k: unknown): WallKind | undefined => WALL_KINDS.find(x => x.id === k)?.id;
/** Nobody chose: a wall that is mostly photos is one of photos. */
export const guessKind = (posts: P[]): WallKind => (posts.length >= 6 && posts.filter(hasPhoto).length >= posts.length * 0.6 ? "fotos" : "todo");
/** What it opens with. */
export const chipOf = (kind: WallKind): WallChip | null => (kind === "fotos" ? "fotos" : null);
export function layoutFor(kind: WallKind, chip: WallChip | null): WallLayout {
  if (chip === "fotos") return "photos";
  if (chip === "charlas") return "talk";
  if (chip === "reposts") return "grid";
  if (kind === "blog") return "blog";
  return kind === "charlas" && !chip ? "talk" : "grid";
}
/** Columns of the same width, each photo in the shortest one: whatever comes later never moves the ones before. */
export function masonry(heights: number[], cols: number, gap: number): number[][] {
  const h = Array(cols).fill(0) as number[], out: number[][] = h.map(() => []);
  heights.forEach((x, i) => { const c = h.indexOf(Math.min(...h)); out[c].push(i); h[c] += x + gap; });
  return out;
}
