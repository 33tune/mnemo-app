"use client";
import { useDragWindow } from "@/lib/useDragWindow";
/**
 * Explorar (2026-11-26, pedido del usuario): one place for search, your
 * favorites and the community's cards (/api/explore: only cards made with
 * care, rotating). On a computer it is a panel on the right ("dock"); on a
 * phone, a full screen ("screen"). Replaces the old favorites bar.
 * myLand's look: #0E0C12, the pink #FF4F94, Unbounded titles, glass.
 */
import { proList } from "@/lib/pro";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { ExploreItem } from "./ExploreThumb";
import HRow from "./HRow";
import StickerWall from "./StickerWall";
import { SalasTab } from "@/components/rooms/RoomLists";
import { useUiFlags } from "@/lib/chatRooms";
import { VerifyExploreNotice } from "@/components/verify/Verify";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { EXPLORE_TABS, type ExploreTab } from "@/lib/explore";
import { useShortcuts } from "@/hooks/useShortcuts";
import { barShortcuts, changedSince, readSeenSigs, writeSeenSigs, type Shortcut } from "@/lib/shortcuts";
import { cleanSearchQuery, type SearchHit } from "@/lib/userSearch";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import { track } from "@/lib/track";
import { loadExplore, saveExplore, markExploreReopen } from "@/lib/exploreMemory";
import { V6Icon } from "@/components/v6/icons";
import { timeAgo } from "@/lib/comments";

export const EXPLORE_PANEL_ID = "mnemo-explore";
/** The dock's width on a computer (2026-11-28: wider, more presence). */
export const EXPLORE_DOCK_W = 640;
// Grafito (2026-11-28): a solid old-Mac window, Aqua chips, lime for what is on.
const font = "var(--gf-font)";

function FavAvatar({ s, changed, onOpen }: { s: Shortcut; changed: boolean; onOpen: (s: Shortcut) => void }) {
  return (
    <a href={`/${s.handle}`} draggable={false} onClick={() => onOpen(s)} title={`@${s.handle}`} aria-label={`@${s.handle}${changed ? ", cambió su card" : ""}`}
      className="v6-explore__online" data-changed={changed || undefined}>
      <span style={{ background: s.bg, color: s.nameColor }}>
        {s.photo ? <img src={s.photo} alt="" draggable={false} /> : <i style={{ font: "700 20px var(--v6-font)", fontStyle: "normal" }}>{(s.name || s.handle).slice(0, 1).toUpperCase()}</i>}
      </span>
      <b data-no-i18n="">{s.handle}</b>
    </a>
  );
}

export default function ExplorePanel({ mode, onClose, onSwipe, top = 14, bottom = 14, right = 14 }: {
  mode: "dock" | "screen"; onClose?: () => void; top?: number; bottom?: number; right?: number;
  /** v6 (4b): «Deslizar» goes back to Descubrir (the phone's Dock tab). */
  onSwipe?: () => void;
}) {
  const viewer = useViewerId();
  const sc = useShortcuts(true);
  // Explorar recuerda dónde estabas (exploreMemory.ts): what it showed last time.
  const [mem] = useState(() => loadExplore<ExploreItem>());
  const [tab, setTab] = useState<ExploreTab>(() => (mem && EXPLORE_TABS.some(t => t.id === mem.tab) ? mem.tab as ExploreTab : "para"));
  // Feed (2026-11-28): Explorar has two sections, the cards and the Feed.
  // (The Feed has its own panel since 2026-11-28; Explorar = the cards.)
  const section = "cards" as const;
  // Explorar › Stickers (2026-11-28): Cards | Stickers.
  // Salas de chat (2026-12-01): Cards | Salas | Stickers.
  const [part, setPart] = useState<"cards" | "salas" | "stickers">(() => { try { const v = sessionStorage.getItem("ml_explore_part"); return v === "stickers" || v === "salas" ? v : "cards"; } catch { return "cards"; } });
  useEffect(() => { try { sessionStorage.setItem("ml_explore_part", part); } catch { /* private mode */ } }, [part]);
  const ui = useUiFlags();
  const showSalas = !!ui?.salas;
  const [items, setItems] = useState<ExploreItem[] | null>(mem?.items ?? null);
  const [more, setMore] = useState(mem?.more ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [editFavs, setEditFavs] = useState(false);
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const query = cleanSearchQuery(q);
  const reqId = useRef(0);
  // Para ti: one random seed per visit (a new mix each time Explorar opens).
  const seed = useRef(mem?.seed || Math.random().toString(36).slice(2, 12));
  const scrollRef = useRef<HTMLDivElement>(null);
  const memRef = useRef({ section, tab, items, more });
  memRef.current = { section, tab, items, more };
  const lastScroll = useRef(mem?.scroll ?? 0);
  const remember = useCallback(() => {
    const m = memRef.current;
    saveExplore({ ...m, seed: seed.current, scroll: lastScroll.current });
  }, []);
  /** A card was opened: keep the place, and (computer) reopen Explorar on the next page. */
  const leaving = useCallback(() => { if (scrollRef.current) lastScroll.current = scrollRef.current.scrollTop; remember(); markExploreReopen(); }, [remember]);
  // Back where it was: the scroll, once the remembered cards are on screen.
  useEffect(() => {
    if (mem?.scroll && scrollRef.current) scrollRef.current.scrollTop = mem.scroll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Kept while scrolling (throttled) and when the panel closes.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let t = 0;
    const on = () => { lastScroll.current = el.scrollTop; if (!t) t = window.setTimeout(() => { t = 0; remember(); }, 400); };
    el.addEventListener("scroll", on, { passive: true });
    return () => { el.removeEventListener("scroll", on); if (t) window.clearTimeout(t); remember(); };
  }, [remember]);
  useEffect(() => { remember(); }, [section, tab, items, more, remember]);

  useEffect(() => { track("search", { explore: mode }); }, [mode]);
  useEffect(() => {
    if (!onClose) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const load = useCallback(async (t: ExploreTab, offset: number) => {
    const id = ++reqId.current;
    setFailed(false);
    try {
      const [r, pros] = await Promise.all([fetch(`/api/explore?tab=${t}&offset=${offset}&limit=18&seed=${seed.current}`), proList().catch(() => new Map())]);
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json() as { items?: ExploreItem[]; more?: boolean };
      // Pro (2026-11-30): their cells get the frame of light and the badge.
      j.items = j.items?.map(x => (pros.has(x.userId) ? { ...x, pro: pros.get(x.userId)!.tier } : x));
      if (id !== reqId.current) return;
      setItems(prev => {
        if (!offset) return j.items ?? [];
        const seen = new Set((prev ?? []).map(x => x.userId));
        return [...(prev ?? []), ...(j.items ?? []).filter(x => !seen.has(x.userId))];
      });
      setMore(!!j.more);
    } catch {
      // A failed load is not "no cards": say so and offer to try again.
      if (id === reqId.current) { setFailed(true); if (!offset) setItems(prev => prev ?? []); }
    }
    finally { if (id === reqId.current) setLoadingMore(false); }
  }, []);
  const firstLoad = useRef(!!(mem?.items?.length));
  useEffect(() => {
    // Restored from memory: keep those cards (the next page loads on scroll).
    if (firstLoad.current) { firstLoad.current = false; return; }
    setItems(null); load(tab, 0);
  }, [tab, load]);
  // Infinite scroll: the next page loads when the end of the grid comes near.
  const endRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef({ more, loadingMore, failed, n: 0, tab });
  moreRef.current = { more, loadingMore, failed, n: items?.length ?? 0, tab };
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const m = moreRef.current;
      if (!e.isIntersecting || !m.more || m.loadingMore || m.failed || !m.n) return;
      setLoadingMore(true);
      load(m.tab, m.n);
    }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, items === null, !!query, section]);

  useEffect(() => {
    if (!query) { setHits(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal }).then(r => r.json())
        .then((d: { results?: SearchHit[] }) => setHits(d.results ?? [])).catch(() => {});
    }, 220);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  useEffect(() => {
    if (!sc.list) return;
    const r = changedSince(sc.list, readSeenSigs());
    if (r.dirty) writeSeenSigs(r.seen);
    setChanged(r.changed);
  }, [sc.list]);
  const markSeen = (s: Shortcut) => { if (s.sig) writeSeenSigs({ ...readSeenSigs(), [s.userId]: s.sig }); };

  const toggleFavorite = useCallback(async (it: ExploreItem) => {
    if (!viewer) return;
    const next = !it.favorite;
    setItems(list => list?.map(x => (x.userId === it.userId ? { ...x, favorite: next } : x)) ?? list);
    track(next ? "favorite_add" : "favorite_remove", { from: "explore" });
    const sb = createClient();
    const { error } = next
      ? await sb.from("favorites").insert({ user_id: viewer, target_user_id: it.userId })
      : await sb.from("favorites").delete().eq("user_id", viewer).eq("target_user_id", it.userId);
    if (error && !(next && error.code === "23505")) {
      setItems(list => list?.map(x => (x.userId === it.userId ? { ...x, favorite: !next } : x)) ?? list);
      if (next && isVerifyError(error)) requestVerify();
      return;
    }
    sc.reload(true);
  }, [viewer, sc]);

  const favs = sc.list ? barShortcuts(sc.list) : [];
  const dock = mode === "dock";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    // Solid (no backdrop blur): the room behind animates, and the blur was
    // redone on every frame while scrolling the cards.
    ? { position: "fixed", top, right, bottom, width: `min(${EXPLORE_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 16, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom, zIndex: 2147481050 };
  const pad = dock ? 16 : 12;
  // v6 (4b): the grid's filters (Nuevas and En vivo live in Llegaron hoy / En línea ahora and in Descubrir).
  const GRID_TABS = EXPLORE_TABS.filter(t => t.id === "para" || t.id === "visitadas" || t.id === "holo" || t.id === tab);

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={EXPLORE_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Explorar" className="v6 v6-explore"
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className="v6-nav" style={{ paddingTop: dock ? 0 : "env(safe-area-inset-top, 0px)", height: dock ? 50 : "calc(50px + env(safe-area-inset-top, 0px))" }} {...drag.headProps}>
        <span className="v6-nav__side">
          {onClose && <button type="button" className="v6-btn v6-gel2 v6-press v6-btn--icon" onClick={onClose} aria-label="Cerrar Explorar" title="Cerrar"><V6Icon name="x" size={17} /></button>}
        </span>
        <span className="v6-nav__title">Explorar</span>
        <span className="v6-nav__side" style={{ justifyContent: "flex-end" }}>
          {onSwipe && <button type="button" className="v6-btn v6-gel2 v6-press" onClick={onSwipe}><V6Icon name="discover" size={15} />Deslizar</button>}
        </span>
      </div>

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-y", padding: `0 0 24px`, WebkitOverflowScrolling: "touch", background: "var(--v6-page)" }}>
        <div style={{ padding: `12px ${pad}px 0` }}>
          <label className="v6-search">
            <V6Icon name="search" size={16} />
            <input value={q} onChange={e => setQ(e.target.value)} maxLength={40} placeholder="Buscar @usuario o nombre" aria-label="Buscar cards" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Borrar búsqueda"><V6Icon name="x" size={14} /></button>}
          </label>
        </div>
        {query ? (
          <div className="v6-group" style={{ margin: `12px ${pad}px 0` }}>
            {hits === null && <p style={{ color: "var(--v6-ink3)", margin: 0, padding: "12px 14px" }}>Buscando…</p>}
            {hits && hits.length === 0 && <p style={{ color: "var(--v6-ink2)", margin: 0, padding: "12px 14px" }}>No hay cards con “{q.trim()}”.</p>}
            {hits && hits.map(h => (
              <a key={h.handle} href={`/${h.handle}`} onClick={leaving} className="v6-cell" style={{ minHeight: 60 }}>
                <span style={{ width: 42, height: 42, borderRadius: 11, background: h.bg, flex: "none", overflow: "hidden", display: "grid", placeItems: "center" }}>
                  {h.photo && <img src={h.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: "block", font: "600 15px var(--v6-font)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">{h.name}</span>
                  <span style={{ font: "500 13px var(--v6-font)", color: "var(--v6-ink3)" }} data-no-i18n="">@{h.handle}</span>
                </span>
              </a>
            ))}
          </div>
        ) : (
          <>
            <div style={{ padding: `12px ${pad}px 0` }}>
              <div role="tablist" aria-label="Qué explorar" className="v6-seg v6-seg--fill">
                {(showSalas ? [["cards", "Cards"], ["salas", "Salas"], ["stickers", "Stickers"]] as const : [["cards", "Cards"], ["stickers", "Stickers"]] as const).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={part === k} onClick={() => { setPart(k); if (k === "salas") track("explore_salas"); }}>{l}</button>
                ))}
              </div>
            </div>
            {part === "salas" && showSalas ? <div style={{ padding: `0 ${pad}px` }}><SalasTab /></div> : part === "stickers" ? <div style={{ margin: `12px ${pad}px 0` }}><StickerWall dock={dock} /></div> : <>
            <ArrivedToday pad={pad} onOpen={leaving} />
            <OnlineNow pad={pad} onOpen={leaving} />
            {viewer && sc.list && (
              <>
                <V6Label pad={pad} action={favs.length > 0 && (
                  <button type="button" className="v6-link" onClick={() => setEditFavs(v => !v)} aria-expanded={editFavs}>{editFavs ? "Listo" : "Editar"}</button>)}>Tus favoritos</V6Label>
                {editFavs ? (
                  <div className="v6-group" style={{ margin: `0 ${pad}px` }}>
                    {sc.list.map(s => (
                      <div key={s.userId} className="v6-cell" style={{ opacity: s.hidden ? .5 : 1 }}>
                        <span style={{ width: 32, height: 32, borderRadius: 9, overflow: "hidden", background: s.bg, flex: "none" }}>
                          {s.photo && <img src={s.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </span>
                        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">@{s.handle}</span>
                        <button type="button" className="v6-chip v6-chip--sm" onClick={() => sc.setFlags(s.userId, { pinned: !s.pinned })} aria-pressed={s.pinned}>{s.pinned ? "Fijado" : "Fijar"}</button>
                        <button type="button" className="v6-chip v6-chip--sm" onClick={() => sc.setFlags(s.userId, { hidden: !s.hidden })} aria-pressed={!s.hidden}>{s.hidden ? "Oculto" : "Visible"}</button>
                      </div>
                    ))}
                  </div>
                ) : favs.length ? (
                  <div style={{ padding: `0 ${pad}px` }}>
                    <HRow label="Tus favoritos" gap={10}>
                      {favs.map(s => <FavAvatar key={s.userId} s={s} changed={changed.has(s.userId)} onOpen={x => { track("explore_card", { tab: "fav" }); markSeen(x); leaving(); }} />)}
                    </HRow>
                  </div>
                ) : (
                  <p style={{ margin: `0 ${pad + 4}px`, color: "var(--v6-ink3)", font: "500 14px var(--v6-font)" }}>Toca el corazón de una sala y aparece acá.</p>
                )}
              </>
            )}
            <div style={{ padding: `18px ${pad}px 10px` }}>
              <VerifyExploreNotice />
              <div className="v6-chips" role="tablist" aria-label="Ordenar cards">
                {GRID_TABS.map(t => (
                  <button key={t.id} type="button" role="tab" className="v6-chip" aria-selected={tab === t.id} onClick={() => { if (t.id !== tab) { setTab(t.id); track("explore_tab", { tab: t.id }); if (t.id === "vivo") track("live_open"); } }}>
                    {t.id === "vivo" && <span className="v6-gem" aria-hidden />}{t.label}
                  </button>
                ))}
              </div>
            </div>
            {items === null ? (
              <div className="v6-explore__grid">
                {Array.from({ length: 9 }, (_, i) => <div key={i} className="v6-skel" style={{ aspectRatio: "3 / 4", borderRadius: 0 }} />)}
              </div>
            ) : items.length === 0 && failed ? (
              <div style={{ padding: `0 ${pad}px` }}><button type="button" className="v6-btn v6-gel2 v6-press v6-btn--xl" onClick={() => { setItems(null); load(tab, 0); }}>No se pudieron cargar. Reintentar</button></div>
            ) : items.length === 0 ? (
              <p style={{ color: "var(--v6-ink3)", margin: `4px ${pad + 4}px` }}>{tab === "vivo" ? "Nadie en vivo ahora. Vuelve en un rato." : "Todavía no hay cards acá."}</p>
            ) : (
              <div className="v6-explore__grid">
                {items.map((it, i) => <GridCell key={it.userId} item={it} onOpen={() => { track("explore_card", { tab, pos: i }); leaving(); }} />)}
              </div>
            )}
            <div ref={endRef} aria-hidden style={{ height: 1 }} />
            {items && items.length > 0 && failed && (
              <div style={{ padding: `12px ${pad}px 0` }}><button type="button" className="v6-btn v6-gel2 v6-press v6-btn--xl" onClick={() => { setLoadingMore(true); load(tab, items.length); }}>Reintentar</button></div>
            )}
            {loadingMore && <p style={{ textAlign: "center", color: "var(--v6-ink3)", font: "500 13px var(--v6-font)" }}>Cargando…</p>}
            </>}
          </>
        )}
      </div>
    </section>
  );
}

function V6Label({ children, action, pad }: { children: React.ReactNode; action?: React.ReactNode; pad: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: `20px ${pad + 4}px 10px` }}>
      <h3 style={{ margin: 0, font: "750 20px var(--v6-font)", letterSpacing: "-0.02em", color: "var(--v6-ink)" }}>{children}</h3>{action}
    </div>
  );
}

/** One room in the grid (3 columns, 3 px apart, 3:4, like a photo gallery). */
function GridCell({ item, onOpen }: { item: ExploreItem; onOpen: () => void }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  const tag = item.live ? "EN VIVO" : item.isNew ? "NUEVA" : null;
  return (
    <a href={`/${item.handle}`} onClick={onOpen} data-explore-card="" aria-label={`${item.name} (@${item.handle})`} className="v6-explore__cell">
      <img src={item.thumb} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
      {tag && <span className={`v6-discover__tag${item.live ? " v6-discover__tag--live" : ""}`} style={{ position: "absolute", left: 5, top: 5, height: 17, fontSize: 9.5, padding: "0 6px" }}>{tag}</span>}
      {item.pro && <img src={item.pro === "founder" ? "/pro/badge-founder.webp" : "/pro/badge-pro.webp"} alt={item.pro === "founder" ? "Fundador" : "Pro"} width={18} height={18} style={{ position: "absolute", right: 5, top: 5, width: 18, height: 18 }} />}
      <span className="v6-explore__name" data-no-i18n="">@{item.handle}</span>
    </a>
  );
}

/** Llegaron hoy (4b): the newest rooms, big, with Visitar at the thumb. */
function ArrivedToday({ pad, onOpen }: { pad: number; onOpen: () => void }) {
  const [list, setList] = useState<ExploreItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/explore?tab=nuevas&offset=0&limit=12").then(r => (r.ok ? r.json() : null))
      .then((j: { items?: ExploreItem[] } | null) => { if (alive) setList((j?.items ?? []).filter(x => x.isNew)); }).catch(() => { if (alive) setList([]); });
    return () => { alive = false; };
  }, []);
  if (list && list.length === 0) return null;
  return (
    <>
      <V6Label pad={pad}>Llegaron hoy</V6Label>
      <div className="v6-explore__arrived" style={{ paddingLeft: pad, paddingRight: pad, scrollPaddingLeft: pad }}>
        {list === null && [0, 1].map(i => <div key={i} className="v6-skel" style={{ flex: "none", width: 210, height: 270, borderRadius: 16 }} />)}
        {list?.map((it, i) => (
          <a key={it.userId} href={`/${it.handle}`} onClick={() => { track("explore_card", { tab: "llegaron", pos: i }); onOpen(); }} className="v6-explore__new">
            <img src={it.thumb} alt="" loading="lazy" decoding="async" draggable={false} />
            <span className="v6-discover__tag" style={{ position: "absolute", left: 8, top: 8 }}>NUEVA</span>
            <span className="v6-explore__newfoot">
              <span style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
                <b data-no-i18n="" style={{ font: "750 14px var(--v6-font)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{it.handle}</b>
                {it.createdAt && <span style={{ font: "500 12px var(--v6-font)", opacity: 0.8 }}>{timeAgo(it.createdAt)}</span>}
              </span>
              <span className="v6-btn v6-gel" style={{ height: 30, flex: "none" }}>Visitar</span>
            </span>
          </a>
        ))}
      </div>
    </>
  );
}

/** En línea ahora (4b): who is on myLand now, with the presence ring and the total. */
function OnlineNow({ pad, onOpen }: { pad: number; onOpen: () => void }) {
  const [list, setList] = useState<ExploreItem[] | null>(null);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/explore?tab=vivo&offset=0&limit=30").then(r => (r.ok ? r.json() : null))
      .then((j: { items?: ExploreItem[]; more?: boolean } | null) => {
        if (!alive) return;
        const l = (j?.items ?? []).filter(x => !x.unverified);
        setList(l); setTotal(l.length + (j?.more ? 1 : 0));
      }).catch(() => { if (alive) setList([]); });
    return () => { alive = false; };
  }, []);
  if (!list || list.length === 0) return null;
  return (
    <>
      <V6Label pad={pad}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="v6-gem" aria-hidden style={{ width: 9, height: 9, borderRadius: 5 }} />En línea ahora <span data-no-i18n="" style={{ font: "600 14px var(--v6-mono)", color: "var(--v6-ink3)" }}>· {total}{total > list.length ? "+" : ""}</span></span></V6Label>
      <div style={{ padding: `0 ${pad}px` }}>
        <HRow label="En línea ahora" gap={12}>
          {list.map(it => (
            <a key={it.userId} href={`/${it.handle}`} onClick={onOpen} className="v6-explore__online" aria-label={`@${it.handle}, en línea`}>
              <span><img src={it.thumb} alt="" loading="lazy" decoding="async" draggable={false} /></span>
              <b data-no-i18n="">{it.handle}</b>
            </a>
          ))}
        </HRow>
      </div>
    </>
  );
}

/** The button that opens Explorar: replaces the favorites bar (computer). */
export function ExploreButton({ open, onToggle, left = 0, right = 0, bottom = 16, at, compact = false, inline = false, iconOnly = false }: {
  open: boolean; onToggle: () => void; left?: number; right?: number; bottom?: number | string;
  /** Explicit position (a phone: next to the other buttons) instead of centered. */
  at?: React.CSSProperties; compact?: boolean;
  /** Inside a row (BottomDock, next to the Feed button): no position of its own. */
  inline?: boolean;
  /** A round icon button (phone profile, next to Feed, heart and Compartir). */
  iconOnly?: boolean;
}) {
  const viewer = useViewerId();
  const sc = useShortcuts(!!viewer);
  const [anyChanged, setAnyChanged] = useState(false);
  useEffect(() => {
    if (!sc.list) return;
    const seen = readSeenSigs();
    setAnyChanged(sc.list.some(s => s.sig && s.userId in seen && seen[s.userId] !== s.sig));
  }, [sc.list]);
  const favs = sc.list && !compact ? barShortcuts(sc.list).slice(0, 3) : [];
  const center = `calc(${left}px + (100vw - ${left + right}px) / 2)`;
  // Inside the computer's glass dock (inline, not compact) it is a plain segment; alone it is its own glass pill.
  const docked = inline && !compact;
  return (
    <button type="button" data-mnemo-ui="" data-export-skip="" onClick={onToggle} aria-expanded={open} aria-controls={open ? EXPLORE_PANEL_ID : undefined}
      aria-label={anyChanged ? "Explorar (hay favoritos con cambios)" : "Explorar"} className={docked ? "gf-dockbtn" : "gf-glass gf-dockbtn"}
      style={{ ...(inline ? { position: "relative" as const } : { position: "fixed" as const, ...(at ?? { left: center, transform: "translateX(-50%)", bottom }) }), zIndex: 2147480900, height: compact ? 44 : 42, borderRadius: 999,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: iconOnly ? 0 : favs.length ? "0 6px 0 18px" : compact ? "0 16px" : "0 18px", cursor: "pointer",
        ...(iconOnly ? { width: 44 } : {}), border: "none", color: open ? "var(--gf-ink)" : "var(--gf-ink2)", font: `500 15px ${font}`,
        ...(docked && !open ? { background: "transparent", boxShadow: "none" } : {}) }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
      {!iconOnly && "Explorar"}
      {favs.length > 0 && (
        <span aria-hidden style={{ display: "flex", marginLeft: 4 }}>
          {favs.map((s, i) => (
            <span key={s.userId} style={{ width: 28, height: 28, borderRadius: 14, marginLeft: i ? -9 : 0, overflow: "hidden", background: s.bg,
              boxShadow: "0 0 0 2px var(--gf-group), 0 1px 3px rgba(0,0,0,.2)" }}>
              {s.photo && <img src={s.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
            </span>
          ))}
        </span>
      )}
      {anyChanged && <span aria-hidden className="gf-gem" style={{ margin: "0 6px 0 2px" }} />}
    </button>
  );
}
