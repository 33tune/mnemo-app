/**
 * Buscador de la Vitrina: cada categoría busca en un catálogo público, DESDE EL NAVEGADOR (CORS abierto). Ni Supabase
 * ni Vercel reciben un solo pedido. Sin clave: Open Library (libros), AniList (anime), TVmaze (series), Apple /
 * iTunes Search (películas), Wikipedia (juegos). Con NEXT_PUBLIC_RAWG_KEY (gratis, rawg.io/apidocs) los juegos salen
 * de RAWG, y con NEXT_PUBLIC_TMDB_KEY (gratis) las películas de TMDB, en español (mejores catálogos y portadas).
 * Cuidados: solo desde 2 letras, 350 ms después de la última tecla (lo hace el componente), un pedido a la vez (el
 * anterior se cancela) y lo ya buscado queda en memoria mientras la página está abierta.
 */
import type { ShelfItem, ShelfKind } from "./shelf";

export type Hit = ShelfItem;
const cache = new Map<string, Hit[]>();
const RAWG_KEY = process.env.NEXT_PUBLIC_RAWG_KEY ?? "";
/** TMDB (gratis, themoviedb.org/settings/api): mejor catálogo de películas, en español. Sin clave: Apple. */
const TMDB_KEY = process.env.NEXT_PUBLIC_TMDB_KEY ?? "";

const yearOf = (v: unknown) => { const n = parseInt(String(v ?? "").slice(0, 4), 10); return n > 1800 && n < 2100 ? n : undefined; };
const get = async (url: string, signal: AbortSignal, init?: RequestInit) => {
  const r = await fetch(url, { ...init, signal, referrerPolicy: "no-referrer", credentials: "omit" });
  if (!r.ok) throw new Error(`http_${r.status}`);
  return r.json();
};

async function books(q: string, signal: AbortSignal): Promise<Hit[]> {
  const d = await get(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&lang=es&limit=10&fields=key,title,author_name,first_publish_year,cover_i`, signal);
  return (d.docs ?? []).map((b: { key: string; title: string; author_name?: string[]; first_publish_year?: number; cover_i?: number }) => ({
    k: "book", s: "ol", id: b.key, t: b.title, y: yearOf(b.first_publish_year), by: b.author_name?.[0],
    img: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : undefined,
  }));
}
async function anime(q: string, signal: AbortSignal): Promise<Hit[]> {
  const query = `query($q:String){Page(perPage:10){media(search:$q,type:ANIME,isAdult:false,sort:SEARCH_MATCH){id title{romaji english} seasonYear startDate{year} coverImage{large} studios(isMain:true){nodes{name}}}}}`;
  const d = await get("https://graphql.anilist.co", signal, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query, variables: { q } }) });
  return (d.data?.Page?.media ?? []).map((m: { id: number; title: { romaji: string; english?: string }; seasonYear?: number; startDate?: { year?: number }; coverImage?: { large?: string }; studios?: { nodes?: { name: string }[] } }) => ({
    k: "anime", s: "al", id: String(m.id), t: m.title.english || m.title.romaji, y: yearOf(m.seasonYear ?? m.startDate?.year),
    by: m.studios?.nodes?.[0]?.name, img: m.coverImage?.large,
  }));
}
async function shows(q: string, signal: AbortSignal): Promise<Hit[]> {
  const d = await get(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`, signal);
  return (d ?? []).slice(0, 10).map(({ show: s }: { show: { id: number; name: string; premiered?: string; image?: { medium?: string }; network?: { name: string }; webChannel?: { name: string } } }) => ({
    k: "show", s: "tvm", id: String(s.id), t: s.name, y: yearOf(s.premiered), by: s.network?.name ?? s.webChannel?.name,
    img: s.image?.medium?.replace(/^http:/, "https:"),
  }));
}
async function movies(q: string, signal: AbortSignal): Promise<Hit[]> {
  if (TMDB_KEY) {
    const d = await get(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&language=es-ES&include_adult=false&query=${encodeURIComponent(q)}`, signal);
    return (d.results ?? []).slice(0, 10).map((m: { id: number; title: string; release_date?: string; poster_path?: string | null }) => ({
      k: "movie", s: "tmdb", id: String(m.id), t: m.title, y: yearOf(m.release_date), img: m.poster_path ? `https://image.tmdb.org/t/p/w300${m.poster_path}` : undefined,
    }));
  }
  const d = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=movie&entity=movie&limit=10&country=us`, signal);
  return (d.results ?? []).map((m: { trackId: number; trackName: string; releaseDate?: string; artistName?: string; artworkUrl100?: string }) => ({
    k: "movie", s: "itu", id: String(m.trackId), t: m.trackName, y: yearOf(m.releaseDate), by: m.artistName,
    img: m.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/300x450bb."),
  }));
}
async function games(q: string, signal: AbortSignal): Promise<Hit[]> {
  if (RAWG_KEY) {
    const d = await get(`https://api.rawg.io/api/games?key=${RAWG_KEY}&search=${encodeURIComponent(q)}&page_size=10&search_precise=true`, signal);
    return (d.results ?? []).map((g: { id: number; slug: string; name: string; released?: string; background_image?: string; platforms?: { platform: { name: string } }[] }) => ({
      k: "game", s: "rawg", id: g.slug, t: g.name, y: yearOf(g.released), by: g.platforms?.slice(0, 2).map(p => p.platform.name).join(" · "),
      img: g.background_image?.replace("/media/games/", "/media/crop/600/400/games/"),
    }));
  }
  // Sin clave: Wikipedia en español, solo páginas que se describen como videojuego.
  const d = await get(`https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=12&gsrsearch=${encodeURIComponent(`${q} videojuego`)}&prop=pageimages|description&piprop=thumbnail&pithumbsize=300`, signal);
  const pages = Object.values(d.query?.pages ?? {}) as { pageid: number; index: number; title: string; description?: string; thumbnail?: { source: string } }[];
  return pages.sort((a, b) => a.index - b.index).filter(p => /videojuego|video game/i.test(p.description ?? ""))
    .slice(0, 10).map(p => ({ k: "game" as const, s: "wiki" as const, id: String(p.pageid), t: p.title.replace(/ \(videojuego.*\)$/i, ""), y: yearOf((p.description ?? "").match(/\b(19|20)\d\d\b/)?.[0]), img: p.thumbnail?.source }));
}

const BY: Record<ShelfKind, (q: string, s: AbortSignal) => Promise<Hit[]>> = { book: books, anime, show: shows, movie: movies, game: games };
export const SOURCE_OF: Record<ShelfKind, string> = { book: "Open Library", anime: "AniList", show: "TVmaze", movie: TMDB_KEY ? "TMDB" : "Apple", game: RAWG_KEY ? "RAWG" : "Wikipedia" };

export async function searchShelf(kind: ShelfKind, q: string, signal: AbortSignal): Promise<Hit[]> {
  const key = `${kind}:${q.trim().toLowerCase()}`;
  const hit = cache.get(key); if (hit) return hit;
  const out = (await BY[kind](q.trim(), signal)).filter(h => h.t);
  cache.set(key, out);
  return out;
}
