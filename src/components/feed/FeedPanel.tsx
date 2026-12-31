"use client";
import { wallCard } from "@/lib/wallAuthors";
import { RoomBack } from "@/components/social/RoomBack";
import { readFeedLook, saveFeedLook, type FeedLook, type RoomBg } from "@/lib/roomBack";
import { DARK, LIGHT, PostLight } from "@/components/post/PostLight";
import { SkelMore } from "@/components/ui/Skeleton";
import { useDragWindow } from "@/lib/useDragWindow";
/**
 * Feed (2026-11-28, pedido del usuario: "que el feed salga de Explorar, con un
 * botón al lado, que se pueda postear desde ahí, que para recargar scrollees
 * para arriba"). Its own panel — a dock on a computer, the whole screen on a
 * phone — with:
 *   - a composer on top that posts on YOUR wall;
 *   - pull to refresh (finger) / keep scrolling up at the top (wheel), or the button;
 *   - what the cards you keep in favorites post and repost, a burst of picture
 *     reposts as one block (lib/feed.ts › groupFeed), and now and then a post
 *     from someone else with many interactions (feedMix.ts puts each page in order);
 *   - replies right here (PostThread), never sending you to the other profile.
 * En piezas (2026-12-26): the same list, in the same order, drawn as an uneven grid (PostGrid / PostTile); a tap opens
 * the post with its conversation over the grid (PostOpen).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { keepSeen, readSeen } from "@/lib/feedSeen";
import { inOrder, liveNow, orderPage, pulseOf, type Answer } from "@/lib/feedMix";
import { loadFeed } from "@/lib/feedLoad";
import { bumpTaste, openTaste, loadTaste } from "@/lib/feedTaste";
import { CARD_W, SPARE, cardPlaces, loadFeedCards } from "@/lib/feedCards";
import { FeedCard } from "./FeedCard";
import type { ExploreItem } from "@/components/explore/ExploreThumb";
import { viewKeys, collapseFeed, repostersLine, itemShows, type FeedItem, type FeedResource, type SuggestedPost } from "@/lib/feed";
import type { PostStyle, WallPost } from "@/lib/wall";
import { timeAgo } from "@/lib/comments";
import { RepostGlyph } from "@/components/wall/WallParts";
import { PostTile, ratioOf, tileItem } from "@/components/post/PostTile";
import { PostGrid, SkelGrid, type GridEntry } from "@/components/post/PostGrid";
import { HOT_AT } from "@/lib/postGrid";
import { onPostRefused } from "@/lib/postImages";
import QuickPost from "@/components/post/QuickPost";
import { loadBlocks, useBlocks } from "@/lib/blocks";
import { isTypingTarget } from "@/components/os/shellLogic";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { readPostDraft } from "@/lib/postDraft";
import { PostOpen } from "@/components/post/PostOpen";
import { mediaRatio } from "@/lib/postGrid";
import { PostThread, type ThreadCtl } from "@/components/wall/PostThread";
import { fragSrc, Gone } from "./Fragments";
import { ResourceViewer, type ResourceTarget } from "@/components/wall/Resources";
import { HeartIcon } from "@/components/canvas/StatsRow";
import { deletePost, reportPost, sendPost, togglePostLike, togglePostRepost, useMe } from "@/hooks/useWall";
import { useViewerId } from "@/lib/viewer";
import { track } from "@/lib/track";
import { markFeedSeen, useFeedBadge } from "./feedBadge";
import { CloseGlyph } from "@/components/gf/GfThemeButton";

export interface FeedDemo {
  viewer: string;
  pages: { items: FeedItem[]; sugg: SuggestedPost[] }[];
  /** Answers of the last hours: where people are writing now. */
  answers?: Answer[];
  pinned: WallPost[];
  /** Cards between the posts. */
  cards?: ExploreItem[];
  thread: (p: WallPost) => ThreadCtl;
  /** Posts with a title, tried out: what is published goes into the list. */
  titles?: boolean;
  publish?: (body: string, style: PostStyle, attach: { ownerId: string; key: string; src: string } | null, title?: string) => void;
}

export const FEED_PANEL_ID = "mnemo-feed";
export const FEED_DOCK_W = 560;
// Grafito (2026-11-28): a solid old-Mac window; white groups; pink only for a given heart.
const ACC = "#FF3D8B";
const font = "var(--gf-font)";
const PULL = 70;

export default function FeedPanel({ mode, onClose, top = 14, bottom = 14, right = 14, newTab, screenTop = 0, embedded, landing, demo, room: given }: {
  /** pane (MyLand OS, Etapa 4a): fills the computer's Social window. */
  mode: "dock" | "screen" | "pane"; onClose?: () => void; top?: number; bottom?: number; right?: number; newTab?: boolean;
  /** MyLand OS (Etapa 2): full-screen panel starting below a bar (Social's). */
  screenTop?: number | string;
  /** MyLand OS: inside Social — no own title / close (Social's bar has them); Actualizar stays. */
  embedded?: boolean;
  /** «Primero el Feed» (feedFirst.ts): this opening is a new account's landing after its card (only for the metric). */
  landing?: boolean;
  /** My room's background (null = none; unset = read it). */
  room?: RoomBg | null;
  /** /dev/feed: made-up posts, nothing is read or saved. */
  demo?: FeedDemo;
}) {
  const landingRef = useRef(landing);
  const signed = useViewerId();
  const viewer = demo ? demo.viewer : signed;
  // What is behind the posts: black (always, until I choose), light, or my room, soft and darker.
  const [mineRoom, setMineRoom] = useState<RoomBg | null>(null), [look, setLook] = useState<FeedLook>("black");
  useEffect(() => { setLook(readFeedLook()); }, []);
  const light = look === "light", { ink: INK, bg: BG } = light ? LIGHT : DARK;
  useEffect(() => {
    if (given !== undefined || demo || !viewer) return;
    let on = true;
    wallCard(createClient(), viewer).then(x => { if (on) setMineRoom(x?.room ?? null); });
    return () => { on = false; };
  }, [given, demo, viewer]);
  const room = given !== undefined ? given : mineRoom, back = look === "room" ? room : null;
  const me = useMe();
  // Writing (QuickPost): the bar grows in place; on a phone it covers the screen. In the same tap, so its keyboard opens; on a computer, N opens it too.
  const [writing, setWriting] = useState(false);
  const phone = usePhoneLayout(), bar = useRef<HTMLDivElement>(null);
  const openWriter = () => { flushSync(() => setWriting(true)); };
  const closeWriter = () => { flushSync(() => setWriting(false)); bar.current?.focus({ preventScroll: true }); };
  /** What was left half written waits in the bar. */
  const half = useMemo(() => (writing || !viewer || demo ? "" : (readPostDraft()?.text ?? "").trim().replace(/\s+/g, " ").slice(0, 80)), [writing, viewer, demo]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key?.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented || isTypingTarget(document.activeElement) || !bar.current?.offsetParent) return;
      e.preventDefault(); scrollRef.current?.scrollTo({ top: 0 }); openWriter();
    };
    // Before the window, which keeps its keys to itself.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  // Feed como Twitter (2026-11-29): one entry per page loaded (each with its own discovery posts).
  const [pages, setPages] = useState<{ items: FeedItem[]; sugg: SuggestedPost[]; order: string[]; live: Record<string, number>; cards?: Map<string, ExploreItem> }[] | null>(null);
  // The cards of this load that have no place yet; each page takes its own when it comes, so nothing on screen moves later.
  const deck = useRef<ExploreItem[]>([]);
  const deal = (order: string[], prev: { order: string[] }[]) => new Map(cardPlaces(order, prev.reduce((n, p) => n + p.order.length, 0)).flatMap(k => { const c = deck.current.length > SPARE ? deck.current.shift() : undefined; return c ? [[k, c] as const] : []; }));
  const items = useMemo(() => (pages ? pages.flatMap(p => p.items) : null), [pages]);
  const pagesRef = useRef(pages); pagesRef.current = pages;
  // false once my favorites ran out: the next pages are the community only.
  const favMoreRef = useRef(true);
  // Fijados (2026-11-29): on top of everyone's Feed for a few days (feed_pins).
  const [pinned, setPinned] = useState<WallPost[]>([]);
  const [favs, setFavs] = useState(0);
  // Feed v3: a new draw of discovery posts on every visit / refresh.
  const seedRef = useRef(Math.random());
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<ResourceTarget | null>(null);
  // The open post (an entry's key) and how many times the list was read again (the grid decides its sizes anew).
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pull, setPull] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const cursorRef = useRef(cursor); cursorRef.current = cursor;
  // Where the posts from before go on, once the new ones ran out.
  const oldRef = useRef<string | null>(null);
  const pinnedRef = useRef(pinned); pinnedRef.current = pinned;
  const load = useCallback(async (next: boolean) => {
    setBusy(true); setFailed(false);
    if (demo) {
      const n = next ? pagesRef.current?.length ?? 0 : 0;
      const d = demo.pages[n], pulse = pulseOf(demo.answers ?? [], demo.viewer), page = { ...d, order: orderPage(d.items, d.sugg, { me: demo.viewer, pulse }), live: liveNow(pulse, [...pulse.keys()]) };
      if (!next) deck.current = [...(demo.cards ?? [])];
      const cards = deal(page.order, next ? pagesRef.current ?? [] : []);
      setPages(list => (next ? [...(list ?? []), { ...page, cards }] : [{ ...page, cards }]));
      if (!next) { setPinned(demo.pinned); setFavs(9); setEpoch(k => k + 1); }
      setMore(n + 1 < demo.pages.length); setBusy(false);
      return;
    }
    try {
      const prev = next ? pagesRef.current ?? [] : [];
      // What this visit already showed, so the next page brings other posts / people.
      const x = [...new Set([...prev.flatMap(p => [...p.items.map(i => i.post?.id), ...p.sugg.map(s => s.post.id)]), ...pinnedRef.current.map(p => p.id)].filter((v): v is string => !!v))];
      const xa = [...new Set(prev.flatMap(p => p.items.filter(i => i.kind !== "post").map(i => i.actor.id)))];
      const args = { seed: seedRef.current, before: next ? cursorRef.current : null, fav: next ? favMoreRef.current : true, x: next ? x.slice(-300) : [], xa: next ? xa.slice(-200) : [], old: next ? oldRef.current : null };
      // 2026-11-30: straight to Supabase from the browser (closer and no Vercel); /api/feed only if that fails.
      let j: { items: FeedItem[]; suggested?: SuggestedPost[]; favs?: number; pinned?: WallPost[]; more: boolean; cursor: string | null; old?: string | null; order?: string[]; live?: Record<string, number> };
      try {
        const sb = createClient();
        const [{ data: { session } }, blocked] = await Promise.all([sb.auth.getSession(), loadBlocks()]);
        if (!session?.user) throw new Error("no session");
        // The cards hold the posts back 0.9 s at most, and never break them.
        const cards = next ? null : loadTaste(sb, session.user.id).then(t => loadFeedCards(sb, session.user.id, t, blocked)).catch(() => []);
        if (!next) deck.current = [];
        j = await loadFeed(sb, session.user.id, args.before, args.seed, args.fav, args.x, args.xa, args.old, readSeen(session.user.id), blocked);
        if (cards) deck.current = await Promise.race([cards, new Promise<ExploreItem[]>(r => setTimeout(() => r([]), 900))]);
      } catch {
        const r = await fetch("/api/feed", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(args) });
        if (!r.ok) throw new Error(String(r.status));
        j = await r.json();
      }
      const page = { items: j.items, sugg: j.suggested ?? [], order: j.order ?? [], live: j.live ?? {}, cards: deal(j.order ?? [], prev) };
      setPages(list => (next ? [...(list ?? []), page] : [page]));
      if (!next) { setFavs(j.favs ?? 0); setPinned(j.pinned ?? []); setEpoch(n => n + 1); }
      favMoreRef.current = !!j.cursor; oldRef.current = j.old ?? null;
      setMore(!!j.more); setCursor(j.cursor);
    } catch { setFailed(true); setPages(list => list ?? []); }
    finally { setBusy(false); }
  }, [demo]);
  const refresh = useCallback(async (how: "pull" | "button" | "post" = "button") => {
    if (refreshing) return;
    setRefreshing(true);
    if (how !== "post") track("feed_refresh", { how });
    seedRef.current = Math.random();
    await load(false);
    markFeedSeen();
    setRefreshing(false);
  }, [load, refreshing]);

  useEffect(() => { if (viewer) { load(false); markFeedSeen(); track("feed_open", landingRef.current ? { mode, landing: true } : { mode }); } }, [viewer, load, mode]);
  // «↑ N posts nuevos» (Etapa 4a): what came in since this load (the same count as the Feed's badge).
  const fresh = useFeedBadge(!!viewer && items !== null);
  const showFresh = () => { if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: "smooth" }); track("feed_refresh", { how: "pill" }); void refresh("post"); };
  useEffect(() => {
    if (!onClose) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !open) onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, open]);

  // Pull to refresh: a finger pulling down at the top, or the wheel going on up.
  const touch = useRef<{ x: number; y: number; active: boolean; dir: number } | null>(null);
  const wheelAcc = useRef(0);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, active: el.scrollTop <= 0, dir: 0 }; };
    const onMove = (e: TouchEvent) => {
      const t = touch.current; if (!t?.active) return;
      const dy = e.touches[0].clientY - t.y;
      // Un gesto de costado (Descubrir, filas) nunca es «tirar para actualizar»: no se cancela el touch.
      if (!t.dir) {
        const dx = e.touches[0].clientX - t.x;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        t.dir = Math.abs(dx) > Math.abs(dy) ? 1 : 2;
      }
      if (t.dir === 1) { t.active = false; return; }
      if (dy > 0 && el.scrollTop <= 0) { setPull(Math.min(PULL * 1.6, dy * 0.55)); if (e.cancelable) e.preventDefault(); }
      else setPull(0);
    };
    const onEnd = () => {
      const was = touch.current?.active; touch.current = null;
      setPull(p => { if (was && p >= PULL) void refresh("pull"); return 0; });
    };
    let tm = 0;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollTop > 0 || e.deltaY >= 0) { wheelAcc.current = 0; setPull(0); return; }
      wheelAcc.current += -e.deltaY;
      setPull(Math.min(PULL * 1.4, wheelAcc.current / 3));
      window.clearTimeout(tm);
      if (wheelAcc.current > PULL * 3) { wheelAcc.current = 0; setPull(0); void refresh("pull"); return; }
      tm = window.setTimeout(() => { wheelAcc.current = 0; setPull(0); }, 260);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart); el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd); el.removeEventListener("wheel", onWheel); window.clearTimeout(tm);
    };
  }, [refresh]);

  const patchPost = (id: string, f: (p: WallPost) => WallPost) => {
    setPages(list => list?.map(pg => ({
      ...pg, items: pg.items.map(it => (it.post?.id === id ? { ...it, post: f(it.post) } : it)),
      sugg: pg.sugg.map(s => (s.post.id === id ? { ...s, post: f(s.post) } : s)),
    })) ?? list);
    setPinned(list => list.map(x => (x.id === id ? f(x) : x)));
  };
  const removePost = (p: WallPost) => {
    setOpenKey(null);
    (demo ? Promise.resolve(true) : deletePost(p.id)).then(ok => {
      if (!ok) return;
      setPages(list => list?.map(pg => ({ ...pg, items: pg.items.filter(it => it.post?.id !== p.id), sugg: pg.sugg.filter(x => x.post.id !== p.id) })) ?? list);
      setPinned(list => list.filter(x => x.id !== p.id));
    });
  };
  // My picture did not pass: that post is gone from the database.
  useEffect(() => onPostRefused(key => {
    setPages(list => list?.map(pg => ({ ...pg, items: pg.items.filter(it => it.post?.attach?.key !== key) })) ?? list);
    setPinned(list => list.filter(x => x.attach?.key !== key));
  }), []);
  const like = (p: WallPost) => {
    if (!demo) bumpTaste(p.author.id, p.liked ? -1 : 1);
    const flip = (x: WallPost) => ({ ...x, liked: !x.liked, likes: Math.max(0, x.likes + (x.liked ? -1 : 1)) });
    patchPost(p.id, flip);
    if (!demo) togglePostLike(p.id).then(r => { if (!r) patchPost(p.id, flip); else patchPost(p.id, x => ({ ...x, liked: r.liked, likes: r.n })); });
  };
  const repost = (p: WallPost) => {
    if (!demo) bumpTaste(p.author.id, p.reposted ? -2 : 2);
    const flip = (x: WallPost) => ({ ...x, reposted: !x.reposted, reposts: Math.max(0, (x.reposts ?? 0) + (x.reposted ? -1 : 1)) });
    patchPost(p.id, flip);
    if (!demo) togglePostRepost(p.id).then(r => { if (!r) patchPost(p.id, flip); else patchPost(p.id, x => ({ ...x, reposted: r.reposted, reposts: r.n })); });
  };
  const postMine = async (body: string, style: PostStyle, attach?: { ownerId: string; key: string; src: string } | null, title?: string): Promise<string | null> => {
    if (!viewer) return "Inicia sesión para escribir.";
    if (demo) { demo.publish?.(body, style, attach ?? null, title); if (demo.publish) void refresh("post"); return null; }
    const e = await sendPost({ owner: viewer, body, style, attach, title });
    if (e) return e;
    track("feed_post", { attach: !!attach, title: !!title });
    void refresh("post");
    return null;
  };
  const openRes = (r: FeedResource) => { setOpen({ ownerId: r.ownerId, ownerHandle: r.ownerHandle, owner: r.owner, key: r.key, src: r.src }); track("resource_open", { from: "feed" }); };

  const blocked = useBlocks();
  const entries = useMemo(() => {
    const pin = new Set(pinned.map(p => p.id));
    // Each page comes with its order decided (feedMix.ts).
    return collapseFeed((pages ?? []).flatMap(pg => inOrder(pg.items.filter(i => itemShows(i, blocked)), pg.sugg.filter(s => !blocked.has(s.post.author.id)), pg.order)))
      .filter(e => !(e.type === "item" && e.item.post && pin.has(e.item.post.id)) && !(e.type === "suggested" && pin.has(e.s.post.id)));
  }, [pages, pinned, blocked]);
  const live = useMemo<Record<string, number>>(() => Object.assign({}, ...(pages ?? []).map(p => p.live)), [pages]);


  // The same entries, as pieces: what each one is for the grid, and the post it opens.
  const { grid, byKey } = useMemo(() => {
    const grid: GridEntry[] = [], byKey = new Map<string, { post?: WallPost; entry?: (typeof entries)[number]; pin?: boolean; card?: ExploreItem }>();
    const cards = new Map((pages ?? []).flatMap(p => [...(p.cards ?? [])]));
    // A card goes after its post; it stays with it.
    const after = (key: string) => {
      const c = cards.get(key);
      if (!c || blocked.has(c.userId) || byKey.has(`card:${c.userId}`)) return;
      grid.push({ key: `card:${c.userId}`, media: "image", photo: "full", ratio: 1.25, thin: true, cap: CARD_W });
      byKey.set(`card:${c.userId}`, { card: c });
    };
    if (pages) for (const p of pinned) {
      if (blocked.has(p.author.id)) continue;
      grid.push({ ...tileItem(`pin:${p.id}`, p, 26), full: true, src: p.attach?.gone ? undefined : p.attach?.src });
      byKey.set(`pin:${p.id}`, { post: p, pin: true });
    }
    for (const e of entries) {
      if (e.type === "group") {
        const one = e.resources.length === 1 ? e.resources[0] : undefined;
        grid.push(one ? { key: e.key, media: "image", extra: -10, src: one.gone ? undefined : one.src } : { key: e.key, media: "group" });
        byKey.set(e.key, { entry: e });
        after(e.key);
        continue;
      }
      const p = e.type === "suggested" ? e.s.post : e.item.post;
      if (!p) continue;
      const tile = tileItem(e.key, p, metaOf(e) ? 26 : 0), n = live[p.id] ?? 0;
      // People writing in it right now: never small, and big from three on.
      grid.push({ ...tile, ...(n ? { mid: true, score: Math.max(tile.score ?? 0, n > 2 ? HOT_AT : 0) } : null), src: p.attach?.gone ? undefined : p.attach?.src });
      byKey.set(e.key, { post: p, entry: e });
      after(e.key);
    }
    return { grid, byKey };
  }, [entries, pinned, pages, live, blocked]);
  const [laid, setLaid] = useState("");

  // Feed v3: which posts were really on screen (for their reach and so discovery
  // never repeats them) — half visible for a moment, sent in small batches.
  const seenSent = useRef(new Set<string>());
  const seenQueue = useRef(new Set<string>());
  /** The posts of those keys: this device remembers them (feedSeen.ts). */
  const shown = useRef(byKey); shown.current = byKey;
  const seenPosts = (keys: string[]) => {
    const ids = new Set(keys.filter(k => /^r?p:/.test(k)).map(k => k.slice(k.lastIndexOf(":") + 1)));
    return [...new Set([...shown.current.values()].flatMap(x => (x.post && ids.has(x.post.id) ? [x.post.id] : [])))];
  };
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || !viewer) return;
    const timers = new Map<Element, number>();
    const io = new IntersectionObserver(list => {
      for (const e of list) {
        const id = (e.target as HTMLElement).dataset.seenId;
        // Feed view cap: one entry = one or more keys (a block of pictures counts each); once per visit.
        const keys = id ? id.split(" ").filter(k => k && !seenSent.current.has(k)) : [];
        if (!keys.length) continue;
        if (e.isIntersecting) timers.set(e.target, window.setTimeout(() => { keys.forEach(k => seenQueue.current.add(k)); keepSeen(viewer, seenPosts(keys)); }, 700));
        else { window.clearTimeout(timers.get(e.target)); timers.delete(e.target); }
      }
    }, { root, threshold: 0.5 });
    root.querySelectorAll("[data-seen-id]").forEach(el => io.observe(el));
    const flush = () => {
      const ids = [...seenQueue.current].filter(id => !seenSent.current.has(id));
      seenQueue.current.clear();
      if (!ids.length) return;
      ids.forEach(id => seenSent.current.add(id));
      createClient().rpc("feed_mark_views", { p_keys: ids.slice(0, 80) }).then(() => {}, () => {});
    };
    const iv = window.setInterval(flush, 4000);
    return () => { io.disconnect(); timers.forEach(t => window.clearTimeout(t)); window.clearInterval(iv); flush(); };
  }, [entries, viewer, laid]);

  const acts = (p: WallPost) => ({
    post: p, accent: ACC, wallBg: BG, viewer, newTab,
    onOpenAttach: (a: NonNullable<WallPost["attach"]>) => { setOpen({ ownerId: a.ownerId, ownerHandle: a.ownerHandle ?? "", key: a.key, src: a.src }); track("resource_open", { from: "feed_post" }); },
    onLike: () => like(p),
    onRepost: viewer && p.wallOwner !== viewer ? () => repost(p) : undefined,
    onDelete: () => removePost(p),
    onReport: () => { reportPost(p.id).then(() => undefined); },
  });
  const renderEntry = (key: string, o: { width: number; big: boolean }) => {
    const x = byKey.get(key);
    if (x?.post) return <PostTile {...acts(x.post)} ink={INK} {...o} onOpen={() => { setOpenKey(key); if (!demo && viewer) openTaste(viewer, x.post!.id, x.post!.author.id); }} meta={x.pin ? <Meta><PinGlyph /><span>Fijado</span></Meta> : x.entry && metaOf(x.entry)} />;
    if (x?.card) return <FeedCard item={x.card} spare={() => deck.current.shift()} viewer={viewer} demo={!!demo} />;
    if (x?.entry?.type === "group") return <GroupTile e={x.entry} all={expanded.has(key)} ink={INK} onAll={() => setExpanded(s => new Set(s).add(key))} onOpen={openRes} />;
    return null;
  };
  const opened = openKey ? byKey.get(openKey)?.post : undefined;

  const dock = mode === "dock";
  const pane = mode === "pane";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top, right, bottom, width: `min(${FEED_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : pane ? { position: "absolute", inset: 0, borderRadius: 0, boxShadow: "none" }
    : { position: "fixed", inset: 0, top: screenTop, bottom, zIndex: 2147481050 };
  const reload = (
    <button type="button" className="gf-btn gf-btn--round" onClick={() => refresh("button")} aria-label="Actualizar" title="Actualizar" disabled={refreshing}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
        style={{ animation: refreshing ? "mnemo-feed-spin .8s linear infinite" : undefined }}><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" /></svg>
    </button>
  );

  // Three little ones: black, light, my room (only if it has something to show).
  const shownLook: FeedLook = look === "room" && !room ? "black" : look;
  const looks = (
    <div className="pstf-looks" role="radiogroup" aria-label="Fondo del Feed">
      {LOOKS.filter(l => l.k !== "room" || room).map(l => (
        <button key={l.k} type="button" role="radio" aria-checked={shownLook === l.k} aria-label={l.t} title={l.t} onClick={() => { saveFeedLook(l.k); setLook(l.k); }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{l.d}</svg>
        </button>
      ))}
    </div>
  );

  return (
    <PostLight.Provider value={light}>
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={FEED_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Feed" className={`gf-win pstf-black${back ? " pstf-room" : ""}${light ? " pstf-light" : ""}`}
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {back && <RoomBack room={back} />}
      {/* Inside Social its bar is the window's: Actualizar goes beside the writer. */}
      {!embedded && (
        <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
          <h2 className="gf-title">Feed</h2>
          {looks}{reload}
          {onClose && <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar Feed" title="Cerrar"><CloseGlyph /></button>}
        </div>
      )}
      <style>{`@keyframes mnemo-feed-spin{to{transform:rotate(360deg)}}`}</style>
      {fresh > 0 && !refreshing && (
        <button type="button" className="ml-feedfresh" onClick={showFresh} aria-label={fresh === 1 ? "1 post nuevo. Actualizar" : `${fresh > 99 ? "99+" : fresh} posts nuevos. Actualizar`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          {fresh === 1 ? "1 post nuevo" : `${fresh > 99 ? "99+" : fresh} posts nuevos`}
        </button>
      )}

      <div ref={scrollRef} className="pstf" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-x pan-y", overscrollBehaviorX: "none", padding: "0 6px 24px", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}>
        <div style={{ height: 6 }} />
        {/* Pull to refresh */}
        <div aria-hidden={!pull && !refreshing} style={{ height: refreshing ? 40 : pull, overflow: "hidden", display: "grid", placeItems: "center", transition: pull ? "none" : "height .2s",
          color: "var(--gf-ink3)", font: `500 12.5px ${font}` }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 16, height: 16, borderRadius: 8, border: "2px solid var(--gf-hair)", borderTopColor: "var(--gf-ink2)",
              animation: refreshing ? "mnemo-feed-spin .8s linear infinite" : undefined, transform: refreshing ? undefined : `rotate(${pull * 4}deg)` }} />
            {refreshing ? "Actualizando…" : pull >= PULL ? "Suelta para actualizar" : "Tira para actualizar"}
          </span>
        </div>

        {viewer === null ? (
          <p style={{ color: "var(--gf-ink2)", margin: "16px 4px" }}>Inicia sesión para ver lo que publican tus favoritos.</p>
        ) : (
          <>
            {viewer && embedded && phone && <div className="pstf-row">{looks}</div>}
            {viewer && (
              <div className="pstf-top" data-writing={writing || undefined}>
                {writing ? <QuickPost attachFor={viewer} onSend={postMine} onClose={closeWriter} words={demo ? true : undefined} titles={demo?.titles} /> : <>
                    <div ref={bar} className="ml-quickpost" role="button" tabIndex={0} onClick={openWriter}
                      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWriter(); } }}>
                      <span className="ml-quickpost__pfp" style={{ borderRadius: me?.pfpRadius ?? "50%", background: me?.bg ?? "var(--ml-panel-2)" }}>
                        {me?.photo && <img src={me.photo} alt="" />}
                      </span>
                      <span className="ml-quickpost__ph" data-half={half ? "" : undefined} data-no-i18n={half ? "" : undefined}>{half || "¿Qué cuentas?"}</span>
                      {!phone && !half && <kbd className="ml-quickpost__key" aria-hidden>N</kbd>}
                      <span className="ml-btn ml-btn--primary ml-quickpost__go">{half ? "Seguir" : "Escribir"}</span>
                    </div>
                    {embedded && <>{!phone && looks}{reload}</>}
                </>}
              </div>
            )}
            {items === null && <SkelGrid rows={4} />}
            {items && entries.length === 0 && !failed && (
              <div style={{ display: "grid", placeItems: "center", gap: 10, padding: "48px 12px", color: "var(--gf-ink2)", textAlign: "center" }}>
                <HeartIcon size={28} />
                <span>{favs > 0 ? "Ya viste todo por ahora. Vuelve más tarde." : "Dale corazón a las cards que te gustan: lo que publiquen y reposteen aparece acá."}</span>
              </div>
            )}
            {!!items && (
              <PostGrid items={grid} epoch={epoch} more={more && !failed} onLaid={setLaid} render={renderEntry}
                deps={key => { const x = byKey.get(key); return [light, x?.post ?? x?.entry ?? x?.card, x?.pin, viewer, newTab, expanded.has(key), x?.post && x.entry ? metaKey(x.entry) : 0]; }}
                seen={key => { const e = byKey.get(key)?.entry; return e ? viewKeys(e).join(" ") : undefined; }}
                onEnd={() => { if (more && !busy && !failed) load(true); }} />
            )}
            {failed && <button type="button" className="gf-btn gf-btn--pill" onClick={() => load(!!items?.length)} style={{ display: "flex", width: "100%", marginTop: 10 }}>Reintentar</button>}
            {busy && !!items?.length && !refreshing && <SkelMore />}
          </>
        )}
      </div>
      {opened && (
        <PostOpen label="Volver al Feed" blocked={!!open} onClose={() => setOpenKey(null)}
          piece={width => <PostTile {...acts(opened)} ink={INK} width={width} whole meta={byKey.get(openKey!)?.entry && metaOf(byKey.get(openKey!)!.entry!)} />}>
          <PostThread key={openKey} flat lima post={opened} viewer={viewer} ink={INK} accent={ACC} wallBg={BG} newTab={newTab}
            ctl={demo?.thread(opened)}
            onReplied={() => { patchPost(opened.id, x => ({ ...x, replies: x.replies + 1 })); }} onRemoved={() => patchPost(opened.id, x => ({ ...x, replies: Math.max(0, x.replies - 1) }))} />
        </PostOpen>
      )}
      {open && <ResourceViewer target={open} accent={ACC} newTab={newTab} onClose={() => setOpen(null)} />}
    </section>
    </PostLight.Provider>
  );
}

const LOOKS: { k: FeedLook; t: string; d: React.ReactNode }[] = [
  { k: "black", t: "Fondo negro", d: <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z" /> },
  { k: "light", t: "Fondo claro", d: <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></> },
  { k: "room", t: "Fondo de mi sala", d: <><path d="M3 4h18v16H3z" /><path d="m3 16 5-5 5 5 3-3 5 5" /></> },
];

function PinGlyph() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ flex: "none" }}><path d="M14 3l7 7-3 1-4 4 1 5-2 1-4-5-5 5-1-1 5-5-5-4 1-2 5 1 4-4z" /></svg>;
}

function SparkGlyph() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ flex: "none" }}><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></svg>;
}

/** A seen post back in the Feed because its conversation kept going (2026-11-30). */
function Back({ n }: { n: number }) {
  return <Meta><span style={{ color: "var(--gf-lime-ink, inherit)", fontWeight: 650 }}>Sigue la conversación{` · ${n} ${n === 1 ? "respuesta" : "respuestas"}`}</span></Meta>;
}

function Meta({ children }: { children: React.ReactNode }) {
  return <div className="pst-meta">{children}</div>;
}

type Entry = ReturnType<typeof collapseFeed>[number];
/** Why it is here: who reposted it, or its conversation went on. */
/** What the line above a piece says, to know when it changed. */
const metaKey = (e: Entry): string => (e.type === "group" ? "" : `${e.reposters?.length ? repostersLine(e.reposters) : e.type === "item" ? e.item.kind + (e.item.actor.handle ?? "") : ""}|${e.type === "suggested" ? e.s.back : e.item.back}`);
function metaOf(e: Entry): React.ReactNode {
  if (e.type === "group") return null;
  const back = e.type === "suggested" ? e.s.back && e.s.post.replies : e.item.back && e.item.post?.replies;
  const line = e.reposters?.length ? repostersLine(e.reposters)
    : e.type === "item" && e.item.kind === "repost_post" ? `${e.item.actor.handle ? `@${e.item.actor.handle}` : "alguien"} reposteó` : null;
  if (line) return <Meta><RepostGlyph /><span data-no-i18n="">{line}</span></Meta>;
  // Only hearts brought it back: there is no conversation to go on with.
  return typeof back === "number" && back > 0 ? <Back n={back} /> : null;
}

/** Pictures someone reposted or added to their card: one shows whole, several as a small board. */
function GroupTile({ e, all, ink, onAll, onOpen }: { e: Extract<Entry, { type: "group" }>; all: boolean; ink: string; onAll: () => void; onOpen: (r: FeedResource) => void }) {
  const by = e.actor.handle ? `@${e.actor.handle}` : "alguien";
  const n = e.resources.length, first = e.resources[0];
  const shown = all ? e.resources : e.resources.slice(0, 4);
  return (
    <div className="pst-group">
      <div className="pst-group__top">{e.verb === "added" ? <SparkGlyph /> : <RepostGlyph />}<span data-no-i18n="" style={{ flex: 1, minWidth: 0 }}>{e.verb === "added"
        ? (n === 1 ? `${by} agregó ${first.key.startsWith("st:") ? "un sticker" : "una imagen"} a su card` : `${by} agregó ${n} cosas a su card`)
        : (n === 1
          ? (e.also?.length ? `${by} y ${e.also.length === 1 ? (e.also[0].handle ? `@${e.also[0].handle}` : "alguien") : `${e.also.length} más`} repostearon un recurso de @${first.ownerHandle || "?"}` : `${by} reposteó un recurso de @${first.ownerHandle || "?"}`)
          : `${by} reposteó ${n} cosas`)}</span>
        <span style={{ flex: "none", opacity: .7, fontWeight: 400 }}>{timeAgo(e.at)}</span></div>
      <div className={`pst-group__pics${n === 1 ? " pst-group__pics--one" : ""}`}>
        {shown.map((r, i) => {
          const rest = !all && i === 3 && n > 4 ? n - 3 : 0;
          return r.gone && !rest ? <Gone key={`${r.key}:${i}`} ink={ink} height={90} style={{ marginTop: 0, borderRadius: 0 }} /> : (
            <button key={`${r.ownerId}:${r.key}:${i}`} type="button" className={`pst-group__pic${n > 1 ? " pst-group__pic--sq" : ""}${n > 1 && r.key.startsWith("im:") ? " pst-group__pic--cover" : ""}`} aria-label={rest ? `Ver las ${n}` : `Abrir recurso de @${r.ownerHandle}`}
              onClick={() => (rest ? onAll() : onOpen(r))} style={n === 1 ? { aspectRatio: `1 / ${mediaRatio(ratioOf(r.src), "image")}` } : undefined}>
              {!r.gone && <img src={fragSrc(r.src, n === 1 ? 400 : 240)} alt="" loading="lazy" draggable={false} />}
              {rest > 0 && <span className="pst-group__more">+{rest}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The button next to Explorar (computer: inside the glass dock; phone: a round glass button) — with the count of new things. */
export function FeedButton({ open, onToggle, count, compact }: { open: boolean; onToggle: () => void; count: number; compact?: boolean }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={FEED_PANEL_ID} aria-label={count ? `Feed, ${count} nuevos` : "Feed"}
      data-mnemo-ui="" data-export-skip="" className={compact ? "gf-glass gf-dockbtn" : "gf-dockbtn"}
      style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: compact ? 44 : 42, padding: compact ? 0 : "0 18px", width: compact ? 44 : undefined,
        borderRadius: 999, cursor: "pointer", border: "none", font: `500 15px ${font}`, color: open ? "var(--gf-ink)" : "var(--gf-ink2)",
        ...(compact ? {} : { background: open ? undefined : "transparent", boxShadow: open ? undefined : "none" }) }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="3.5" width="16" height="7" rx="2.2" /><rect x="4" y="13.5" width="16" height="7" rx="2.2" /></svg>
      {!compact && "Feed"}
      {count > 0 && <span className="gf-badge" style={compact ? { position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, fontSize: 10.5 } : undefined}>{count > 99 ? "99+" : count}</span>}
    </button>
  );
}
