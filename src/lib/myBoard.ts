/**
 * MyBoard (Pocket OS 2, 2026-12-17): boards of images in the back of the card. Pro creates; everyone sees and
 * subscribes (signed in and verified, as favorites).
 *
 * Storage, with no migration: one more row in `canvases` per person, `type = 'myboard'` (the unique index
 * user_id + type keeps it to one). Its RLS is today's: the owner writes their own row, anyone reads public rows.
 * Nothing in the database reads `type <> 'space'` rows (checked 2026-12-17: author_rooms, feed, premium guards,
 * explore all filter `type = 'space'`), so this row changes nothing else. The daily storage cleanup reads every canvases
 * row of the person (runStorageCleanup › collectStoragePaths), so the board images are never deleted as unused.
 * Images go through uploadToStorage: shrunk, s240 / a400 / a960 copies, and moderation (trigger on storage.objects).
 *
 * Nothing here loads until MyBoard is opened (one indexed read of one row).
 * Limits (2026-12-18, user's call): 3 boards per Pro, 15 images each, 60 subscriptions (the row stays under ~15 KB).
 */
import { createClient } from "@/lib/supabase/client";
import { DIRECT_THUMBS, bucketName, variantUrl } from "@/lib/thumbVariants";
import { isMissing } from "@/lib/thumbMissing";
import { resourcesOf } from "@/lib/resources";
import { loadSaved, type SavedPic } from "@/lib/savedPics";

export const MAX_BOARDS = 3;
export const MAX_IMAGES = 15;
export const MAX_SUBS = 60;
export const NAME_MAX = 40;

export interface BoardImg { id: string; src: string; w?: number; h?: number; at: number;
  /** Solo en los álbumes automáticos (Reposts, Mis cosas): de quién es y su clave de recurso (st:/im:), para adjuntarla en un post como siempre. */
  ref?: { o: string; k: string; h?: string } }
export interface Board {
  id: string; name: string;
  /** Color 0–7, pattern 0–5, font 0–2 (BOARD_COLORS / BOARD_PATTERNS / BOARD_FONTS). */
  col: number; pat: number; font: number;
  /** grid = all the same size; collage = 2 of each 12 are 2 × 2. */
  lay: "grid" | "collage";
  imgs: BoardImg[];
  at: number;
}
export interface BoardSub { u: string; b: string }
export interface MyBoardData { v: 1; boards: Board[]; subs: BoardSub[] }
export const EMPTY: MyBoardData = { v: 1, boards: [], subs: [] };

export const BOARD_COLORS = ["#241a5c", "#C2185B", "#B8651B", "#2E7D5B", "#7A5BD8", "#2A6FB8", "#1d1c22", "#B23A3A"];
export const BOARD_PATTERNS: { label: string; css: string }[] = [
  { label: "Puntos", css: "radial-gradient(circle,rgba(255,255,255,.22) 0 2px,transparent 3px) 0 0 / 12px 12px" },
  { label: "Estrellas", css: "radial-gradient(circle at 20% 30%,rgba(255,255,255,.5) 0 1px,transparent 2px) 0 0 / 18px 18px" },
  { label: "Rayas", css: "repeating-linear-gradient(0deg,rgba(255,255,255,.1) 0 1px,transparent 1px 8px)" },
  { label: "Diagonal", css: "repeating-linear-gradient(45deg,rgba(255,255,255,.12) 0 6px,transparent 6px 12px)" },
  { label: "Cuadrícula", css: "repeating-linear-gradient(90deg,rgba(255,255,255,.1) 0 1px,transparent 1px 10px)" },
  { label: "Liso", css: "linear-gradient(transparent,transparent)" },
];
/** [small (cover), big (open board)] */
export const BOARD_FONTS: { label: string; small: string; big: string }[] = [
  { label: "Normal", small: "700 16px var(--font-sans), system-ui, sans-serif", big: "700 32px var(--font-sans), system-ui, sans-serif" },
  { label: "Itálica", small: "italic 400 22px var(--font-serif), Georgia, serif", big: "italic 400 40px var(--font-serif), Georgia, serif" },
  { label: "Máquina", small: "600 15px var(--font-mono), ui-monospace, monospace", big: "600 30px var(--font-mono), ui-monospace, monospace" },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[a-z0-9]{6,24}$/i;
const int = (v: unknown, max: number) => (typeof v === "number" && isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const okSrc = (s: unknown): s is string => typeof s === "string" && s.length < 600 && /^https:\/\//.test(s);
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Only known keys and safe values (written by the owner's browser: never trusted). */
export function cleanMyBoard(raw: unknown): MyBoardData {
  if (!raw || typeof raw !== "object") return { ...EMPTY, boards: [], subs: [] };
  const r = raw as Record<string, unknown>;
  const boards: Board[] = [];
  for (const b of Array.isArray(r.boards) ? r.boards : []) {
    if (!b || typeof b !== "object") continue;
    const x = b as Record<string, unknown>;
    if (typeof x.id !== "string" || !ID.test(x.id) || boards.some(o => o.id === x.id)) continue;
    const imgs: BoardImg[] = [];
    for (const m of Array.isArray(x.imgs) ? x.imgs : []) {
      const y = m as Record<string, unknown>;
      if (!y || typeof y.id !== "string" || !ID.test(y.id) || !okSrc(y.src)) continue;
      imgs.push({ id: y.id, src: y.src, at: int(y.at, 9e15), ...(typeof y.w === "number" ? { w: int(y.w, 20000) } : {}), ...(typeof y.h === "number" ? { h: int(y.h, 20000) } : {}) });
      if (imgs.length >= MAX_IMAGES) break;
    }
    boards.push({
      id: x.id, name: (typeof x.name === "string" ? x.name : "").trim().slice(0, NAME_MAX) || "Board",
      col: int(x.col, BOARD_COLORS.length - 1), pat: int(x.pat, BOARD_PATTERNS.length - 1), font: int(x.font, BOARD_FONTS.length - 1),
      lay: x.lay === "collage" ? "collage" : "grid", imgs, at: int(x.at, 9e15),
    });
    if (boards.length >= MAX_BOARDS) break;
  }
  const subs: BoardSub[] = [];
  for (const s of Array.isArray(r.subs) ? r.subs : []) {
    const y = s as Record<string, unknown>;
    if (!y || typeof y.u !== "string" || !UUID.test(y.u) || typeof y.b !== "string" || !ID.test(y.b)) continue;
    if (subs.some(o => o.u === y.u && o.b === y.b)) continue;
    subs.push({ u: y.u, b: y.b });
    if (subs.length >= MAX_SUBS) break;
  }
  return { v: 1, boards, subs };
}

/** How an open board lays out `n` pictures so they all fit at once (no «Ver más»): columns, and which cells are big
 * (2 × 2) in a collage. 1–4 pictures: 2 columns; more: 3. Collage: the newest is big from 3 pictures, the 8th too
 * from 8 (with 15 that is 7 rows of 3, full). */
export function boardGrid(n: number, collage: boolean): { cols: 2 | 3; big: (i: number) => boolean } {
  const cols = n <= 4 ? 2 : 3;
  return { cols, big: i => collage && ((i === 0 && n >= 3) || (i === 7 && n >= 8)) };
}

/** Cover pictures of a board: the 3 newest. */
export const coverOf = (b: Board) => b.imgs.slice(-3).reverse();

// ── Database ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** One person's MyBoard (null = could not be read; EMPTY when they have none). */
export async function loadMyBoard(userId: string): Promise<MyBoardData | null> {
  const { data, error } = await createClient().from("canvases").select("data").eq("user_id", userId).eq("type", "myboard").maybeSingle();
  if (error) return null;
  return cleanMyBoard(data?.data);
}
/** The same read, shared and kept 3 min in this tab: the room's MyBoard widget, its menu, the Inicio's widget and the
 * post's image picker ask for the same row (one request instead of one each). A save updates it. */
const shared = new Map<string, { at: number; p: Promise<MyBoardData | null> }>();
export function loadMyBoardCached(userId: string): Promise<MyBoardData | null> {
  const c = shared.get(userId);
  if (c && Date.now() - c.at < 180_000) return c.p;
  const p = loadMyBoard(userId).then(d => { if (!d) shared.delete(userId); return d; }, () => { shared.delete(userId); return null; });
  shared.set(userId, { at: Date.now(), p });
  return p;
}
/** Álbum automático «Reposts» (2026-12-21, reemplaza la app Fragmentos): las imágenes y stickers que la persona
 * reposteó, como un board más de solo lectura, gratis y Pro. Id fuera del patrón de los boards reales (nunca choca,
 * nunca se guarda ni se puede suscribir). Una lectura (reposts_of, 60) guardada 3 min en esta pestaña. */
export const REPOSTS_ID = "_reposts";
export const isReposts = (id: string) => id === REPOSTS_ID;
/** Las fotos de los posts que reposteó (2026-12-28): repostear una foto la deja en este álbum. Las que ya no se pueden ver no salen. */
async function repostedPics(userId: string): Promise<{ src: string; at: number; ref: { o: string; k: string } }[]> {
  try {
    const sb = createClient();
    const { data } = await sb.rpc("post_reposts_of", { p_user: userId, p_before: null, p_limit: 50 });
    const reps = ((data ?? []) as { id: string; repost_at: string }[]);
    if (!reps.length) return [];
    const { data: rows } = await sb.from("comments").select("id, attach").in("id", reps.map(r => r.id)).not("attach", "is", null);
    const pics = ((rows ?? []) as { id: string; attach: { o: string; k: string; s: string } }[]).filter(r => !/^st:/.test(r.attach.k) && okSrc(r.attach.s) && r.attach.o !== userId);
    if (!pics.length) return [];
    const { data: ok } = await sb.rpc("attach_ok", { p_owners: pics.map(r => r.attach.o), p_keys: pics.map(r => r.attach.k), p_srcs: pics.map(r => r.attach.s) });
    const good = new Set(((ok ?? []) as { i: number; ok: boolean }[]).filter(x => x.ok).map(x => x.i - 1));
    const when = new Map(reps.map(r => [r.id, Date.parse(r.repost_at) || 0]));
    return pics.filter((_, i) => good.has(i)).map(r => ({ src: r.attach.s, at: when.get(r.id) ?? 0, ref: { o: r.attach.o, k: r.attach.k } })).sort((a, b) => b.at - a.at);
  } catch { return []; }
}
const repostShared = new Map<string, { at: number; p: Promise<Board> }>();
export function repostsBoard(imgs: BoardImg[]): Board {
  return { id: REPOSTS_ID, name: "Reposts", col: 6, pat: 0, font: 0, lay: "grid", imgs, at: 0 };
}
export function loadRepostsCached(userId: string): Promise<Board> {
  const c = repostShared.get(userId);
  if (c && Date.now() - c.at < 180_000) return c.p;
  const sb = createClient();
  const p = Promise.all([sb.rpc("reposts_of", { p_user: userId, p_before: null, p_limit: 60 }), repostedPics(userId)]).then(([{ data, error }, pics]) => {
    if (error) { repostShared.delete(userId); return repostsBoard([]); }
    const rows = ((data ?? []) as { owner_id: string; rkey: string; src: string; created_at?: string; at?: string }[])
      .filter(r => r.owner_id !== userId && /^(st|im):/.test(r.rkey) && okSrc(r.src))
      .map(r => ({ src: r.src, at: Date.parse(r.created_at ?? r.at ?? "") || 0, ref: { o: r.owner_id, k: r.rkey } }));
    // Llegan del más nuevo al más viejo; un board guarda del más viejo al más nuevo.
    const all = [...rows.reverse(), ...pics.reverse()].sort((a, b) => a.at - b.at);
    return repostsBoard(all.filter((r, i) => all.findIndex(x => x.src === r.src) === i).map((r, i) => ({ id: `r${i}`, ...r })));
  }, () => { repostShared.delete(userId); return repostsBoard([]); });
  repostShared.set(userId, { at: Date.now(), p });
  return p;
}
/** Álbum automático «Mis cosas» (2026-12-27, pedido del usuario): los stickers de la card y las imágenes públicas de la sala, gratis y Pro,
 * para usarlos en un post. De solo lectura, como Reposts. Lo que ya se publicó: una lectura chica (sala publicada, ~7 KB) y otra que
 * dice cuáles se pueden usar (attach_ok: las que escondió o le quitaron no salen), guardadas 3 min. */
export const THINGS_ID = "_things";
/** Un álbum que se arma solo: no se edita, no se sube ahí, no se puede suscribir. */
export const isAuto = (id: string) => id === REPOSTS_ID || id === THINGS_ID || id === SAVED_ID;
/** Álbum automático «Guardados» (2026-12-28): las fotos de otros que guardé (savedPics.ts). Solo lo ve su dueña. */
export const SAVED_ID = "_saved";
export const savedBoard = (l: SavedPic[]): Board => ({ id: SAVED_ID, name: "Guardados", col: 1, pat: 5, font: 0, lay: "grid", at: 0, imgs: l.map(s => ({ id: s.id, src: s.src, at: s.at, ref: { o: s.o, k: s.k, h: s.h } })) });
export const loadSavedBoard = (me: string): Promise<Board> => loadSaved(me).then(l => savedBoard(l ?? []));
export const thingsBoard = (imgs: BoardImg[]): Board => ({ id: THINGS_ID, name: "Mis cosas", col: 5, pat: 1, font: 0, lay: "grid", imgs, at: 0 });
type Rooms = { profiles?: unknown; images?: unknown };
/** De una sala publicada, sus imágenes con la clave con que un post las nombra. */
export function thingsOf(userId: string, room: Rooms): BoardImg[] {
  const cards = Array.isArray(room.profiles) ? room.profiles as { stickers?: unknown }[] : [], list = <T,>(v: unknown) => (Array.isArray(v) ? v as T[] : []);
  return resourcesOf(cards.flatMap(c => list<import("@/types").CardSticker>(c?.stickers)), list<import("@/types").CanvasImage>(room.images))
    .filter(r => okSrc(r.src)).map((r, i) => ({ id: `t${i}`, src: r.src, at: 0, ref: { o: userId, k: r.key } }));
}
const thingShared = new Map<string, { at: number; p: Promise<Board> }>();
export function loadThingsCached(userId: string): Promise<Board> {
  const c = thingShared.get(userId);
  if (c && Date.now() - c.at < 180_000) return c.p;
  const read = async (): Promise<Board> => {
    const sb = createClient();
    const { data, error } = await sb.from("canvases").select("profiles:data->published->profiles, images:data->published->images").eq("user_id", userId).eq("type", "space").maybeSingle();
    if (error) throw error;
    const imgs = thingsOf(userId, (data ?? {}) as Rooms);
    if (!imgs.length) return thingsBoard([]);
    const { data: ok, error: e } = await sb.rpc("attach_ok", { p_owners: imgs.map(m => m.ref!.o), p_keys: imgs.map(m => m.ref!.k), p_srcs: imgs.map(m => m.src) });
    if (e) throw e;
    const good = new Set((ok as { i: number; ok: boolean }[]).filter(x => x.ok).map(x => x.i - 1));
    return thingsBoard(imgs.filter((_, i) => good.has(i)));
  };
  const p = read().catch(() => { thingShared.delete(userId); return thingsBoard([]); });
  thingShared.set(userId, { at: Date.now(), p });
  return p;
}
/** Several people's boards at once (Suscripciones): one query. */
export async function loadBoardsOf(userIds: string[]): Promise<Map<string, MyBoardData>> {
  const out = new Map<string, MyBoardData>();
  const ids = [...new Set(userIds)].slice(0, MAX_SUBS);
  if (!ids.length) return out;
  const { data } = await createClient().from("canvases").select("user_id, data").in("user_id", ids).eq("type", "myboard");
  for (const row of (data ?? []) as { user_id: string; data: unknown }[]) out.set(row.user_id, cleanMyBoard(row.data));
  return out;
}
/** Save my whole row (the owner's own row: RLS «Usuario gestiona sus canvases»). */
export async function saveMyBoard(userId: string, d: MyBoardData): Promise<boolean> {
  const { error } = await createClient().from("canvases").upsert(
    { user_id: userId, type: "myboard", name: "myboard", data: cleanMyBoard(d), updated_at: new Date().toISOString() },
    { onConflict: "user_id,type" });
  if (!error) shared.set(userId, { at: Date.now(), p: Promise.resolve(cleanMyBoard(d)) });
  return !error;
}

// ── Subir desde «Publicar» (2026-12-27): la imagen va a un board mío y de ahí al post ──────────────────────────────
/** Where a picture goes when I do not say: the board I used last that has room. Null = a new one; false = everything is full. */
export function boardForUpload(boards: Board[]): Board | null | false {
  const used = (b: Board) => Math.max(b.at, ...b.imgs.map(m => m.at));
  const room = boards.filter(b => b.imgs.length < MAX_IMAGES).sort((a, b) => used(b) - used(a));
  return room[0] ?? (boards.length < MAX_BOARDS ? null : false);
}
/** The board that is made when there is none with room. */
export const POSTS_BOARD = "Mis posts";
const changed = new Set<(userId: string, d: MyBoardData) => void>();
/** MyBoard open somewhere else on the page (the back, the room) takes the new row, or its next save would undo it. */
export const onBoardAdd = (f: (userId: string, d: MyBoardData) => void) => { changed.add(f); return () => { changed.delete(f); }; };
/** Adds a picture to one of my boards, on the row as it is now. A full board never drops an old one: a post may be showing it. */
export async function addToBoard(userId: string, boardId: string | null, src: string): Promise<{ board: Board; img: BoardImg } | null> {
  const now = await loadMyBoard(userId);
  if (!now) return null;
  const to = (boardId ? now.boards.find(b => b.id === boardId && b.imgs.length < MAX_IMAGES) : undefined) ?? boardForUpload(now.boards);
  if (to === false) return null;
  const img: BoardImg = { id: newId(), src, at: Date.now() };
  const board: Board = to ? { ...to, imgs: [...to.imgs, img] } : { id: newId(), name: POSTS_BOARD, col: 0, pat: 0, font: 0, lay: "grid", imgs: [img], at: Date.now() };
  const next = { ...now, boards: to ? now.boards.map(b => (b.id === to.id ? board : b)) : [...now.boards, board] };
  if (!(await saveMyBoard(userId, next))) return null;
  changed.forEach(f => f(userId, cleanMyBoard(next)));
  return { board, img };
}

// ── Pictures: the stored copies (s240 grid, a400 big cell, a960 viewer), never Vercel ─────────────────────────────
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
/** The stored copy of `u` for `size` (240 still; 400 / 960 animated); the original when it is not ours or the copy is
 * known missing (ThumbFallback swaps a copy that fails for the original). */
export function boardPic(u: string, size: 240 | 400 | 960): string {
  if (!DIRECT_THUMBS) return u;
  const v = variantUrl(u, size, size !== 240, SB);
  if (!v) return u;
  const name = bucketName(v, SB);
  return name && isMissing(name) ? u : v;
}
