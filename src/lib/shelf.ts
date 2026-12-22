/**
 * Vitrina (2026-12-22, maqueta): juegos, películas, series, anime y libros favoritos de la dueña.
 *
 * Datos: `card.shelf` (se guarda con la card, como `bestFriends` o `roomApps`). Sin tabla, sin RPC, sin migración: la
 * visita la lee con la card que ya bajó (perfil ISR). Tope: 6 por categoría (30 en total, ~5 KB de JSON).
 * Portadas: se enlazan de los CDN públicos de cada catálogo (Open Library, AniList, TVMaze, Apple, RAWG, Wikimedia):
 * nada se sube a Supabase, así que no suma egress ni archivos. Solo se aceptan esos hosts (un JSON editado a mano no
 * puede meter una imagen de cualquier lado).
 */

export type ShelfKind = "game" | "movie" | "show" | "anime" | "book";
export const SHELF_KINDS: readonly ShelfKind[] = ["game", "movie", "show", "anime", "book"];
export const KIND_LABEL: Record<ShelfKind, string> = { game: "Juegos", movie: "Películas", show: "Series", anime: "Anime", book: "Libros" };
export const KIND_ONE: Record<ShelfKind, string> = { game: "juego", movie: "película", show: "serie", anime: "anime", book: "libro" };
/** De qué catálogo salió (para el link «Ver en…» y la atribución). */
export type ShelfSrc = "ol" | "al" | "tvm" | "itu" | "tmdb" | "rawg" | "wiki";
export const SRC_LABEL: Record<ShelfSrc, string> = { ol: "Open Library", al: "AniList", tvm: "TVmaze", itu: "Apple TV", tmdb: "TMDB", rawg: "RAWG", wiki: "Wikipedia" };

export interface ShelfItem {
  k: ShelfKind; s: ShelfSrc;
  /** Id en su catálogo (para no repetir y para el link). */
  id: string;
  /** Título, año, autor / estudio / plataforma. */
  t: string; y?: number; by?: string;
  /** Portada (https, solo hosts de IMG_HOSTS). */
  img?: string;
}
export interface Shelf { items: ShelfItem[] }

export const MAX_PER_KIND = 6;
const IMG_HOSTS = [
  "covers.openlibrary.org", "archive.org", "s4.anilist.co", "static.tvmaze.com", "media.rawg.io", "upload.wikimedia.org",
  "image.tmdb.org", "cdn.cloudflare.steamstatic.com", "shared.cloudflare.steamstatic.com",
];
const okImg = (v: unknown): v is string => {
  if (typeof v !== "string" || v.length > 300) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (IMG_HOSTS.includes(u.hostname) || /^is\d-ssl\.mzstatic\.com$/.test(u.hostname) || /^ia\d+\.us\.archive\.org$/.test(u.hostname));
  } catch { return false; }
};
const str = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const SRCS: readonly ShelfSrc[] = ["ol", "al", "tvm", "itu", "tmdb", "rawg", "wiki"];

/** Solo lo conocido y seguro (el JSON de la card lo escribe el navegador de su dueña: nunca confiar). */
export function cleanShelf(raw: unknown): Shelf | undefined {
  const list = raw && typeof raw === "object" && Array.isArray((raw as Shelf).items) ? (raw as Shelf).items : null;
  if (!list) return undefined;
  const out: ShelfItem[] = [], seen = new Set<string>(), per: Record<string, number> = {};
  for (const r of list.slice(0, 60) as unknown[]) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const k = SHELF_KINDS.includes(o.k as ShelfKind) ? (o.k as ShelfKind) : null;
    const s = SRCS.includes(o.s as ShelfSrc) ? (o.s as ShelfSrc) : null;
    const id = str(o.id, 60), t = str(o.t, 90);
    if (!k || !s || !id || !t) continue;
    const key = `${k}:${s}:${id}`;
    if (seen.has(key) || (per[k] ?? 0) >= MAX_PER_KIND) continue;
    seen.add(key); per[k] = (per[k] ?? 0) + 1;
    const it: ShelfItem = { k, s, id, t };
    if (typeof o.y === "number" && o.y > 1800 && o.y < 2100) it.y = Math.round(o.y);
    const by = str(o.by, 60); if (by) it.by = by;
    if (okImg(o.img)) it.img = o.img;
    out.push(it);
  }
  return out.length ? { items: out } : undefined;
}

export const byKind = (sh: Shelf | undefined, k: ShelfKind) => (sh?.items ?? []).filter(i => i.k === k);
export const sameItem = (a: ShelfItem, b: ShelfItem) => a.k === b.k && a.s === b.s && a.id === b.id;

/** Agregar (al final de su categoría; si ya está, no cambia nada; si la categoría está llena, null). */
export function addItem(sh: Shelf | undefined, it: ShelfItem): Shelf | null {
  const items = sh?.items ?? [];
  if (items.some(x => sameItem(x, it))) return sh ?? { items };
  if (items.filter(x => x.k === it.k).length >= MAX_PER_KIND) return null;
  return { items: [...items, it] };
}
export function removeItem(sh: Shelf | undefined, it: ShelfItem): Shelf | undefined {
  const items = (sh?.items ?? []).filter(x => !sameItem(x, it));
  return items.length ? { items } : undefined;
}
/** El primero de su categoría = el favorito (la estrella). */
export function makeTop(sh: Shelf | undefined, it: ShelfItem): Shelf | undefined {
  if (!sh) return sh;
  const rest = sh.items.filter(x => !sameItem(x, it));
  const k = rest.findIndex(x => x.k === it.k);
  rest.splice(k < 0 ? rest.length : k, 0, it);
  return { items: rest };
}

/** Link a su ficha en el catálogo de donde salió. */
export function itemHref(it: ShelfItem): string {
  const q = encodeURIComponent(it.id);
  switch (it.s) {
    case "ol": return `https://openlibrary.org${it.id.startsWith("/") ? it.id : `/works/${q}`}`;
    case "al": return `https://anilist.co/anime/${q}`;
    case "tvm": return `https://www.tvmaze.com/shows/${q}`;
    case "itu": return `https://tv.apple.com/movie/${q}`;
    case "tmdb": return `https://www.themoviedb.org/movie/${q}`;
    case "rawg": return `https://rawg.io/games/${q}`;
    case "wiki": return `https://es.wikipedia.org/wiki/${encodeURIComponent(it.t.replace(/ /g, "_"))}`;
  }
}

/** Lo que muestra el widget chico: el favorito de cada categoría primero, después el resto. */
export function highlights(sh: Shelf | undefined, n: number): ShelfItem[] {
  const items = sh?.items ?? [];
  const tops = SHELF_KINDS.map(k => items.find(i => i.k === k)).filter((x): x is ShelfItem => !!x);
  const rest = items.filter(i => !tops.includes(i));
  return [...tops, ...rest].slice(0, n);
}
