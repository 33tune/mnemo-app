"use client";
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
 *     from someone else with many interactions (withSuggested);
 *   - replies right here (PostThread), never sending you to the other profile.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { loadFeed } from "@/lib/feedLoad";
import { groupFeed, spreadSuggested, discoveryEvery, viewKeys, collapseFeed, repostersLine, type FeedItem, type FeedResource, type SuggestedPost } from "@/lib/feed";
import { cleanPostStyle, wallError, type PostStyle, type WallPost } from "@/lib/wall";
import { timeAgo } from "@/lib/comments";
import { PostView, RepostGlyph, Composer } from "@/components/wall/WallParts";
import { PostThread } from "@/components/wall/PostThread";
import { fragSrc, Gone } from "./Fragments";
import { ResourceViewer, thumbOf, type ResourceTarget } from "@/components/wall/Resources";
import { HeartIcon } from "@/components/canvas/StatsRow";
import { togglePostLike, togglePostRepost } from "@/hooks/useWall";
import { useViewerId } from "@/lib/viewer";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { track } from "@/lib/track";
import { markFeedSeen } from "./feedBadge";
import { useGfTheme, gfInk } from "@/lib/gfTheme";
import GfThemeButton, { CloseGlyph } from "@/components/gf/GfThemeButton";
import { FeedRoomPost, useFeedRooms } from "@/components/rooms/RoomLists";
import { NavBar, BarButton } from "@/components/v6/ui";
import { useShortcuts } from "@/hooks/useShortcuts";
import { barShortcuts } from "@/lib/shortcuts";
import { useMyPro } from "@/lib/pro";
import { useMe, usePostStyle } from "@/hooks/useWall";
import { designState, OPEN_PRO_STUDIO } from "@/components/pro/DesignPicker";
import { lookSwatch } from "@/components/pro/Look";
import { V6Icon } from "@/components/v6/icons";

export const FEED_PANEL_ID = "mnemo-feed";
export const FEED_DOCK_W = 560;
// Grafito (2026-11-28): a solid old-Mac window; white groups; pink only for a given heart.
const ACC = "#FF3D8B";
const font = "var(--gf-font)";
const PULL = 70;

export default function FeedPanel({ mode, onClose, top = 14, bottom = 14, right = 14, newTab }: {
  mode: "dock" | "screen"; onClose?: () => void; top?: number; bottom?: number; right?: number; newTab?: boolean;
}) {
  const viewer = useViewerId();
  const [gfT] = useGfTheme();
  const { ink: INK, bg: BG } = gfInk(gfT);
  const ON = gfT === "dark" ? "#4AA8F5" : "#1569C2";
  // Feed como Twitter (2026-11-29): one entry per page loaded (each with its own discovery posts).
  const [pages, setPages] = useState<{ items: FeedItem[]; sugg: SuggestedPost[] }[] | null>(null);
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
  const [thread, setThread] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pull, setPull] = useState(0);
  // v6 (4c/4e): «Nuevo post» as its own page; a favorite's avatar shows only their posts.
  const [writing, setWriting] = useState(false);
  const [only, setOnly] = useState<string | null>(null);
  // What was new for each favorite = what came after my last visit (read before markFeedSeen moves it).
  const [seenAt] = useState(() => { try { return Date.parse(localStorage.getItem("ml_feed_seen") ?? "") || 0; } catch { return 0; } });
  const sc = useShortcuts(!!viewer);
  const favRow = useMemo(() => (sc.list ? barShortcuts(sc.list) : []), [sc.list]);
  useEffect(() => {
    if (!writing) return;
    const off = () => setWriting(false);
    window.addEventListener(OPEN_PRO_STUDIO, off);
    return () => window.removeEventListener(OPEN_PRO_STUDIO, off);
  }, [writing]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const cursorRef = useRef(cursor); cursorRef.current = cursor;
  const pinnedRef = useRef(pinned); pinnedRef.current = pinned;
  const load = useCallback(async (next: boolean) => {
    setBusy(true); setFailed(false);
    try {
      const prev = next ? pagesRef.current ?? [] : [];
      // What this visit already showed, so the next page brings other posts / people.
      const x = [...new Set([...prev.flatMap(p => [...p.items.map(i => i.post?.id), ...p.sugg.map(s => s.post.id)]), ...pinnedRef.current.map(p => p.id)].filter((v): v is string => !!v))];
      const xa = [...new Set(prev.flatMap(p => p.items.filter(i => i.kind !== "post").map(i => i.actor.id)))];
      const args = { seed: seedRef.current, before: next ? cursorRef.current : null, fav: next ? favMoreRef.current : true, x: next ? x.slice(-300) : [], xa: next ? xa.slice(-200) : [] };
      // 2026-11-30: straight to Supabase from the browser (closer and no Vercel); /api/feed only if that fails.
      let j: { items: FeedItem[]; suggested?: SuggestedPost[]; favs?: number; pinned?: WallPost[]; more: boolean; cursor: string | null };
      try {
        const sb = createClient();
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user) throw new Error("no session");
        j = await loadFeed(sb, session.user.id, args.before, args.seed, args.fav, args.x, args.xa);
      } catch {
        const r = await fetch("/api/feed", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(args) });
        if (!r.ok) throw new Error(String(r.status));
        j = await r.json();
      }
      const page = { items: j.items, sugg: j.suggested ?? [] };
      setPages(list => (next ? [...(list ?? []), page] : [page]));
      if (!next) { setFavs(j.favs ?? 0); setPinned(j.pinned ?? []); }
      favMoreRef.current = !!j.cursor;
      setMore(!!j.more); setCursor(j.cursor);
    } catch { setFailed(true); setPages(list => list ?? []); }
    finally { setBusy(false); }
  }, []);
  const refresh = useCallback(async (how: "pull" | "button" | "post" = "button") => {
    if (refreshing) return;
    setRefreshing(true);
    if (how !== "post") track("feed_refresh", { how });
    seedRef.current = Math.random();
    await load(false);
    markFeedSeen();
    setRefreshing(false);
  }, [load, refreshing]);

  useEffect(() => { if (viewer) { load(false); markFeedSeen(); track("feed_open", { mode }); } }, [viewer, load, mode]);
  useEffect(() => {
    if (!onClose) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !open && !writing) onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, open, writing]);

  // Endless scroll.
  const endRef = useRef<HTMLDivElement>(null);
  const st = useRef({ more, busy, cursor, failed });
  st.current = { more, busy, cursor, failed };
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const s = st.current;
      if (e.isIntersecting && s.more && !s.busy && !s.failed) load(true);
    }, { root: scrollRef.current, rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, items === null]);

  // Pull to refresh: a finger pulling down at the top, or the wheel going on up.
  const touch = useRef<{ y: number; active: boolean } | null>(null);
  const wheelAcc = useRef(0);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => { touch.current = { y: e.touches[0].clientY, active: el.scrollTop <= 0 }; };
    const onMove = (e: TouchEvent) => {
      const t = touch.current; if (!t?.active) return;
      const dy = e.touches[0].clientY - t.y;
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
      items: pg.items.map(it => (it.post?.id === id ? { ...it, post: f(it.post) } : it)),
      sugg: pg.sugg.map(s => (s.post.id === id ? { ...s, post: f(s.post) } : s)),
    })) ?? list);
    setPinned(list => list.map(x => (x.id === id ? f(x) : x)));
  };
  const like = (p: WallPost) => {
    const flip = (x: WallPost) => ({ ...x, liked: !x.liked, likes: Math.max(0, x.likes + (x.liked ? -1 : 1)) });
    patchPost(p.id, flip);
    togglePostLike(p.id).then(r => { if (!r) patchPost(p.id, flip); else patchPost(p.id, x => ({ ...x, liked: r.liked, likes: r.n })); });
  };
  const repost = (p: WallPost) => {
    const flip = (x: WallPost) => ({ ...x, reposted: !x.reposted, reposts: Math.max(0, (x.reposts ?? 0) + (x.reposted ? -1 : 1)) });
    patchPost(p.id, flip);
    togglePostRepost(p.id).then(r => { if (!r) patchPost(p.id, flip); else patchPost(p.id, x => ({ ...x, reposted: r.reposted, reposts: r.n })); });
  };
  const postMine = async (body: string, style: PostStyle, attach?: { ownerId: string; key: string; src: string } | null): Promise<string | null> => {
    if (!viewer) return "Inicia sesión para escribir.";
    const s = cleanPostStyle(style);
    const st = Object.keys(s).length ? s : null;
    const { error } = attach
      ? await createClient().rpc("post_wall_v2", { p_owner: viewer, p_body: body, p_parent: null, p_style: st, p_attach: { o: attach.ownerId, k: attach.key, s: attach.src } })
      : await createClient().rpc("post_wall_v2", { p_owner: viewer, p_body: body, p_parent: null, p_style: st, p_attach: null });
    if (error) { if (isVerifyError(error)) requestVerify(); return wallError(error.message); }
    track("feed_post", { attach: !!attach });
    setWriting(false);
    void refresh("post");
    return null;
  };
  const openRes = (r: FeedResource) => { setOpen({ ownerId: r.ownerId, ownerHandle: r.ownerHandle, owner: r.owner, key: r.key, src: r.src }); track("resource_open", { from: "feed" }); };

  const entries = useMemo(() => {
    const pin = new Set(pinned.map(p => p.id));
    const every = discoveryEvery(favs);
    // 2026-11-30: the community from the top too (by date it only got in when newer than my favorites).
    return collapseFeed((pages ?? []).flatMap(pg => spreadSuggested(groupFeed(pg.items), pg.sugg, every)))
      .filter(e => !(e.type === "item" && e.item.post && pin.has(e.item.post.id)) && !(e.type === "suggested" && pin.has(e.s.post.id)))
      .filter(e => !only || (e.type === "group" ? e.actor.id === only : e.type === "item" ? e.item.actor.id === only : e.s.post.author?.id === only));
  }, [pages, favs, pinned, only]);
  // v6 (4c): how many new things each favorite brought since my last visit.
  const newBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of items ?? []) if (Date.parse(it.at) > seenAt) m.set(it.actor.id, (m.get(it.actor.id) ?? 0) + 1);
    return m;
  }, [items, seenAt]);

  // Salas de chat (2026-12-01): an open room shared to the Feed sits among the posts by its time, like a post.
  const feedRooms = useFeedRooms();
  const roomsAt = useMemo(() => {
    const at = (e: (typeof entries)[number]): number => Date.parse(e.type === "group" ? e.at : e.type === "suggested" ? e.s.post.createdAt : e.item.at) || 0;
    const before = new Map<number, typeof feedRooms>();
    const tail: typeof feedRooms = [];
    for (const r of [...feedRooms].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
      const t = Date.parse(r.created_at);
      const i = entries.findIndex(e => at(e) < t);
      if (i < 0) tail.push(r); else before.set(i, [...(before.get(i) ?? []), r]);
    }
    return { before, tail };
  }, [entries, feedRooms]);

  // Feed v3: which posts were really on screen (for their reach and so discovery
  // never repeats them) — half visible for a moment, sent in small batches.
  const seenSent = useRef(new Set<string>());
  const seenQueue = useRef(new Set<string>());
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
        if (e.isIntersecting) timers.set(e.target, window.setTimeout(() => { keys.forEach(k => seenQueue.current.add(k)); }, 700));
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
  }, [entries, viewer]);

  const renderPost = (p: WallPost, key: string) => (
    <>
      <PostView post={p} ink={INK} accent={ACC} onColor={ON} wallBg={BG} viewer={viewer} newTab={newTab}
        onOpenAttach={a => { setOpen({ ownerId: a.ownerId, ownerHandle: a.ownerHandle ?? "", key: a.key, src: a.src }); track("resource_open", { from: "feed_post" }); }}
        onLike={() => like(p)}
        onRepost={viewer && p.wallOwner !== viewer ? () => repost(p) : undefined}
        threadOpen={thread === key} onThread={() => setThread(t => (t === key ? null : key))} />
      {thread === key && <PostThread post={p} viewer={viewer} ink={INK} accent={ACC} wallBg={BG} newTab={newTab} lima
        onReplied={() => patchPost(p.id, x => ({ ...x, replies: x.replies + 1 }))} />}
    </>
  );

  const dock = mode === "dock";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top, right, bottom, width: `min(${FEED_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom, zIndex: 2147481050 };
  const pad = dock ? 16 : 12;
  const thumbBtn: React.CSSProperties = { position: "relative", padding: 0, border: "none", borderRadius: 9, overflow: "hidden", cursor: "pointer" };

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={FEED_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Feed" className="gf-win v6 v6-feed"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden", background: "var(--v6-page)" }}>
      <div {...drag.headProps}>
        <NavBar safe={!dock} title="Feed"
          left={<>
            <button type="button" className="v6-btn v6-gel2 v6-press v6-btn--icon" onClick={() => refresh("button")} aria-label="Actualizar" title="Actualizar" disabled={refreshing}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
                style={{ animation: refreshing ? "mnemo-feed-spin .8s linear infinite" : undefined }}><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" /></svg>
            </button>
            {dock && <GfThemeButton />}
          </>}
          right={<>
            {viewer && <BarButton primary icon="pencil" aria-label="Nuevo post" title="Nuevo post" onClick={() => setWriting(true)} />}
            {onClose && <button type="button" className="v6-btn v6-gel2 v6-press v6-btn--icon" onClick={onClose} aria-label="Cerrar Feed" title="Cerrar"><CloseGlyph /></button>}
          </>} />
      </div>
      <style>{`@keyframes mnemo-feed-spin{to{transform:rotate(360deg)}}`}</style>

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-y", overscrollBehaviorX: "none", padding: `0 ${pad}px 24px`, WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}>
        <div style={{ height: 14 }} />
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
            {viewer && favRow.length > 0 && (
              <div className="v6-feed__favs" role="toolbar" aria-label="Tus favoritos">
                {favRow.map(f => {
                  const n = newBy.get(f.userId) ?? 0;
                  const on = only === f.userId;
                  return (
                    <button key={f.userId} type="button" className="v6-feed__fav v6-press" aria-pressed={on} data-new={n > 0 || undefined}
                      aria-label={`Ver solo a @${f.handle}${n ? `, ${n} nuevos` : ""}`} onClick={() => { setOnly(o => (o === f.userId ? null : f.userId)); scrollRef.current?.scrollTo({ top: 0 }); }}>
                      <span className="v6-feed__ring" style={{ background: f.bg, color: f.nameColor }}>
                        {f.photo ? <img src={f.photo} alt="" draggable={false} /> : <i>{(f.name || f.handle).slice(0, 1).toUpperCase()}</i>}
                      </span>
                      {n > 0 && <span className="v6-feed__count">{n > 9 ? "9+" : n}</span>}
                      <b data-no-i18n="">{f.handle}</b>
                    </button>
                  );
                })}
              </div>
            )}
            {only && (
              <div className="v6-feed__only">
                <span>Solo <b data-no-i18n="">@{favRow.find(f => f.userId === only)?.handle ?? ""}</b></span>
                <button type="button" className="v6-link" onClick={() => setOnly(null)}>Ver todo</button>
              </div>
            )}
            {viewer && !only && <WriteRow onOpen={() => setWriting(true)} />}
            {items === null && <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2].map(i => <div key={i} className="gf-skel" style={{ height: 96, borderRadius: 12 }} />)}</div>}
            {items && entries.length === 0 && !failed && (
              <div style={{ display: "grid", placeItems: "center", gap: 10, padding: "48px 12px", color: "var(--gf-ink2)", textAlign: "center" }}>
                <HeartIcon size={28} />
                <span>{favs > 0 ? "Ya viste todo por ahora. Vuelve más tarde." : "Dale corazón a las cards que te gustan: lo que publiquen y reposteen aparece acá."}</span>
              </div>
            )}
            {!!items && pinned.map(p => (
              <div key={`pin:${p.id}`} className="gf-group" style={{ padding: "2px 14px 4px", marginBottom: 12 }}>
                <Meta><PinGlyph /><span>Fijado</span></Meta>
                {renderPost(p, `pin:${p.id}`)}
              </div>
            ))}
            {entries.map((e, idx) => {
              const roomsHere = roomsAt.before.get(idx)?.map(r => <FeedRoomPost key={`room:${r.id}`} room={r} />);
              const node = (() => {
              if (e.type === "suggested") {
                // Feed v4: discovery posts look like any other (no "Nuevo" / "En subida" label).
                return (
                  <div key={e.key} data-seen-id={viewKeys(e).join(" ")} style={{ marginBottom: 12 }}>
                    <div className="gf-group" style={{ padding: "2px 14px 4px" }}>
                      {!!e.reposters?.length && <Meta><RepostGlyph /><span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{repostersLine(e.reposters)}</span></Meta>}
                      {e.s.back && <Back n={e.s.post.replies} />}
                      {renderPost(e.s.post, e.key)}
                    </div>
                  </div>
                );
              }
              if (e.type === "group") {
                const by = e.actor.handle ? `@${e.actor.handle}` : "alguien";
                const all = expanded.has(e.key);
                const n = e.resources.length;
                const shown = all ? e.resources : e.resources.slice(0, 4);
                return (
                  <div key={e.key} data-seen-id={viewKeys(e).join(" ")} className="gf-group" style={{ padding: "10px 14px 14px", marginBottom: 12 }}>
                    <Meta>{e.verb === "added" ? <SparkGlyph /> : <RepostGlyph />}<span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.verb === "added"
                      ? (n === 1 ? `${by} agregó ${e.resources[0].key.startsWith("st:") ? "un sticker" : "una imagen"} a su card` : `${by} agregó ${n} cosas a su card`)
                      : (n === 1
                        ? (e.also?.length ? `${by} y ${e.also.length === 1 ? (e.also[0].handle ? `@${e.also[0].handle}` : "alguien") : `${e.also.length} más`} repostearon un recurso de @${e.resources[0].ownerHandle || "?"}` : `${by} reposteó un recurso de @${e.resources[0].ownerHandle || "?"}`)
                        : `${by} reposteó ${n} cosas`)}</span>
                      <span style={{ marginLeft: "auto", flex: "none", color: "var(--gf-ink3)", fontWeight: 400 }}>{timeAgo(e.at)}</span></Meta>
                    {n === 1 ? (
                      e.resources[0].gone ? <Gone ink={INK} height={160} /> :
                      <button type="button" aria-label={`Abrir recurso de @${e.resources[0].ownerHandle}`} onClick={() => openRes(e.resources[0])}
                        style={{ ...thumbBtn, display: "block", width: "100%", marginTop: 10, borderRadius: 12, background: "transparent" }}>
                        <img src={fragSrc(e.resources[0].src, 560)} alt="" loading="lazy" draggable={false} style={{ display: "block", width: "100%", maxHeight: 340, objectFit: "contain" }} />
                      </button>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 10 }}>
                        {shown.map((r, i) => {
                          const rest = !all && i === 3 && n > 4 ? n - 3 : 0;
                          return (
                            <button key={`${r.ownerId}:${r.key}:${i}`} type="button" aria-label={rest ? `Ver las ${n}` : `Abrir recurso de @${r.ownerHandle}`}
                              onClick={() => (rest ? setExpanded(s => new Set(s).add(e.key)) : r.gone ? undefined : openRes(r))}
                              style={{ ...thumbBtn, aspectRatio: "1", background: "transparent" }}>
                              {r.gone ? <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", padding: 4, background: "rgba(127,127,127,.14)", color: "var(--gf-ink3)", font: `600 10px ${font}` }}>Imagen borrada</span> : <img src={fragSrc(r.src, 220)} alt="" loading="lazy" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
                              {rest > 0 && <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "var(--gf-more)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", font: `600 18px ${font}`, color: INK }}>+{rest}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              const it = e.item;
              if (!it.post) return null;
              const by = it.actor.handle ? `@${it.actor.handle}` : "alguien";
              return (
                <div key={e.key} data-seen-id={viewKeys(e).join(" ") || undefined} className="gf-group" style={{ padding: "2px 14px 4px", marginBottom: 12 }}>
                  {(e.reposters?.length || it.kind === "repost_post") && <Meta><RepostGlyph /><span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.reposters?.length ? repostersLine(e.reposters) : `${by} reposteó`}</span></Meta>}
                  {it.back && <Back n={it.post.replies} />}
                  {renderPost(it.post, e.key)}
                </div>
              );
              })();
              return roomsHere ? <React.Fragment key={`f:${e.key}`}>{roomsHere}{node}</React.Fragment> : node;
            })}
            {!!items && roomsAt.tail.map(r => <FeedRoomPost key={`room:${r.id}`} room={r} />)}
            <div ref={endRef} aria-hidden style={{ height: 1 }} />
            {failed && <button type="button" className="gf-btn gf-btn--pill" onClick={() => load(!!items?.length)} style={{ display: "flex", width: "100%", marginTop: 10 }}>Reintentar</button>}
            {busy && !!items?.length && !refreshing && <p style={{ textAlign: "center", color: "var(--gf-ink3)" }}>Cargando…</p>}
          </>
        )}
      </div>
      {writing && viewer && (
        <div className="v6 v6-npost" role="dialog" aria-label="Nuevo post" aria-modal="true">
          <NavBar safe={!dock} title="Nuevo post"
            left={<BarButton onClick={() => setWriting(false)}>Cancelar</BarButton>}
            right={<button type="submit" form="ml-feed-newpost" className="v6-btn v6-gel v6-press">Publicar</button>} />
          <div className="v6-npost__body">
            <Composer ink={INK} accent={ACC} wallBg={BG} lima attachFor={viewer} placeholder="¿Qué estás pensando?" onSend={postMine} formId="ml-feed-newpost" autoFocus />
          </div>
        </div>
      )}
      {open && <ResourceViewer target={open} accent={ACC} newTab={newTab} onClose={() => setOpen(null)} />}
    </section>
  );
}

function PinGlyph() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ flex: "none" }}><path d="M14 3l7 7-3 1-4 4 1 5-2 1-4-5-5 5-1-1 5-5-5-4 1-2 5 1 4-4z" /></svg>;
}

function SparkGlyph() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ flex: "none" }}><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></svg>;
}

/** A seen post back in the Feed because its conversation kept going (2026-11-30). */
function Back({ n }: { n: number }) {
  return <Meta><span style={{ color: "var(--gf-lime-ink, inherit)", fontWeight: 650 }}>Sigue la conversación{n > 0 ? ` · ${n} ${n === 1 ? "respuesta" : "respuestas"}` : ""}</span></Meta>;
}

function Meta({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 7, color: "var(--gf-ink2)", font: `500 13px ${font}`, marginTop: 8, minWidth: 0 }}>{children}</div>;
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

/** v6 (4c): «¿Qué estás pensando?» + the design you are using now («[muestra] Aero ▾»); both open «Nuevo post». */
function WriteRow({ onOpen }: { onOpen: () => void }) {
  const pro = useMyPro();
  const me = useMe();
  const ps = usePostStyle();
  const ds = pro ? designState(pro.prefs, ps.style) : null;
  const sw = lookSwatch(ds && !ds.plain ? ds.look : undefined);
  return (
    <div className="v6-feed__write">
      <button type="button" className="v6-feed__think" onClick={onOpen}>
        <span className="v6-feed__me" style={{ background: me?.bg ?? "#8a7bff" }}>{me?.photo ? <img src={me.photo} alt="" draggable={false} /> : null}</span>
        <span>¿Qué estás pensando?</span>
      </button>
      <button type="button" className="v6-feed__design v6-gel2 v6-press" onClick={onOpen} aria-label={`Diseño: ${ds?.name ?? "Sin diseño"}`}>
        <span aria-hidden className="v6-feed__sw" style={{ ...sw, ...(ds && !ds.plain ? null : { boxShadow: "inset 0 0 0 1.5px rgba(127,127,127,.6)" }) }} />
        <span data-no-i18n={ds?.preset ? "" : undefined}>{ds && !ds.plain ? ds.name : "Diseño"}</span>
        {!pro && <V6Icon name="lock" size={11} stroke={2.6} />}
        <span aria-hidden style={{ opacity: .6 }}>▾</span>
      </button>
    </div>
  );
}
