"use client";
import { SkelCard, SkelMore } from "@/components/ui/Skeleton";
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
import ExploreThumb, { type ExploreItem } from "./ExploreThumb";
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
import { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PEEK_FAV, peekClick } from "@/lib/profilePeek";
import { avatarSrc } from "@/lib/thumbImages";

export const EXPLORE_PANEL_ID = "mnemo-explore";
/** The dock's width on a computer (2026-11-28: wider, more presence). */
export const EXPLORE_DOCK_W = 640;
// Grafito (2026-11-28): a solid old-Mac window, Aqua chips, lime for what is on.
const font = "var(--gf-font)";

let fontLinked = false;
function useDisplayFont() {
  useEffect(() => {
    if (fontLinked || typeof document === "undefined") return;
    fontLinked = true;
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Unbounded:wght@700;800&display=swap";
    document.head.appendChild(l);
  }, []);
}

function FavAvatar({ s, changed, onOpen }: { s: Shortcut; changed: boolean; onOpen: (s: Shortcut) => void }) {
  return (
    <a href={`/${s.handle}`} draggable={false} onClick={e => { if (peekClick(e, { handle: s.handle, userId: s.userId, photo: s.photo, favorite: true })) return; onOpen(s); }} title={`@${s.handle}`} aria-label={`@${s.handle}${changed ? ", cambió su card" : ""}`}
      style={{ width: 56, flex: "none", textAlign: "center", textDecoration: "none", color: "var(--gf-ink2)", font: `500 11.5px ${font}` }}>
      <span style={{ width: 46, height: 46, borderRadius: 23, margin: "0 auto 4px", display: "grid", placeItems: "center", padding: 2.5, boxSizing: "border-box",
        background: changed ? "conic-gradient(#fff, #c9c9d2, #fff)" : "var(--gf-hair)", boxShadow: changed ? "0 0 8px rgba(255,255,255,.5)" : "none" }}>
      <span style={{ width: "100%", height: "100%", borderRadius: "50%", display: "grid", placeItems: "center", overflow: "hidden", border: "2.5px solid var(--gf-group)", boxSizing: "border-box",
        background: s.bg, color: s.nameColor, font: `700 16px ${font}` }}>
        {s.photo ? <img src={avatarSrc(s.photo)} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : (s.name || s.handle).slice(0, 1).toUpperCase()}
      </span></span>
      <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{s.handle}</span>
    </a>
  );
}

export default function ExplorePanel({ mode, onClose, top = 14, bottom = 14, right = 14, screenTop = 0, embedded, only, hideSalas, startTab, search }: {
  /** pane (MyLand OS, Etapa 4a): fills the computer's Social window. */
  mode: "dock" | "screen" | "pane"; onClose?: () => void; top?: number; bottom?: number; right?: number;
  /** MyLand OS (Etapa 2): full-screen panel starting below a bar (Social's). */
  screenTop?: number | string;
  /** MyLand OS: inside Social — no own title / close (Social's bar has them). */
  embedded?: boolean;
  /** MyLand OS: Social › Salas shows only the rooms (no search, no Cards / Stickers). */
  only?: "salas";
  /** MyLand OS: Social › Explorar — Salas has its own view in Social, so not repeated here. */
  hideSalas?: boolean;
  /** MyLand OS (Etapa 4b): /social/explorar?tab=… opens on that order (over what Explorar remembered). */
  startTab?: ExploreTab;
  /** MyLand OS (2026-12-09): the search lives in Social's title bar (as in the prototype); Explorar shows the results. */
  search?: { q: string; setQ: (q: string) => void };
}) {
  useDisplayFont();
  const viewer = useViewerId();
  const sc = useShortcuts(true);
  // Explorar recuerda dónde estabas (exploreMemory.ts): what it showed last time.
  // A deep link to another order starts that list fresh (the remembered cards belong to another order).
  const [mem] = useState(() => { const m = loadExplore<ExploreItem>(); return startTab && m && m.tab !== startTab ? null : m; });
  const [tab, setTab] = useState<ExploreTab>(() => startTab ?? (mem && EXPLORE_TABS.some(t => t.id === mem.tab) ? mem.tab as ExploreTab : "para"));
  // Feed (2026-11-28): Explorar has two sections, the cards and the Feed.
  // (The Feed has its own panel since 2026-11-28; Explorar = the cards.)
  const section = "cards" as const;
  // Explorar › Stickers (2026-11-28): Cards | Stickers.
  // Salas de chat (2026-12-01): Cards | Salas | Stickers.
  const [part, setPart] = useState<"cards" | "salas" | "stickers">(() => { if (startTab) return "cards"; try { const v = sessionStorage.getItem("ml_explore_part"); return v === "stickers" || v === "salas" ? v : "cards"; } catch { return "cards"; } });
  useEffect(() => { try { sessionStorage.setItem("ml_explore_part", part); } catch { /* private mode */ } }, [part]);
  const ui = useUiFlags();
  const showSalas = !!ui?.salas;
  const salasTab = showSalas && !hideSalas;
  const [items, setItems] = useState<ExploreItem[] | null>(mem?.items ?? null);
  const [more, setMore] = useState(mem?.more ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ownQ, setOwnQ] = useState("");
  const q = search ? search.q : ownQ;
  const setQ = search ? search.setQ : setOwnQ;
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

  // A heart given / taken in the profile preview (bridge) shows here too.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ userId: string; favorite: boolean }>).detail;
      setItems(list => list?.map(x => (x.userId === d.userId ? { ...x, favorite: d.favorite } : x)) ?? list);
      sc.reload(true);
    };
    window.addEventListener(PEEK_FAV, on);
    return () => window.removeEventListener(PEEK_FAV, on);
  }, [sc]);
  const favs = sc.list ? barShortcuts(sc.list) : [];
  const pane = mode === "pane";
  // A computer (its own window or Social's): wider grid, more air.
  const dock = mode === "dock" || pane;
  const drag = useDragWindow(mode === "dock");
  const shell: React.CSSProperties = mode === "dock"
    // Solid (no backdrop blur): the room behind animates, and the blur was
    // redone on every frame while scrolling the cards.
    ? { position: "fixed", top, right, bottom, width: `min(${EXPLORE_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : pane ? { position: "absolute", inset: 0, borderRadius: 0, boxShadow: "none" }
    : { position: "fixed", inset: 0, top: screenTop, bottom, zIndex: 2147481050 };
  const pad = dock ? 16 : 12;
  // MyLand OS (Etapa 4a): the grid leads — 2 columns on a phone, as many as fit on a computer (5 in Social's window).
  const gridCols = !dock ? "1fr 1fr" : pane ? "repeat(auto-fill, minmax(148px, 1fr))" : "repeat(3, 1fr)";

  if (only === "salas") {
    return (
      <section ref={drag.ref as React.RefObject<HTMLElement>} data-mnemo-ui="" data-export-skip="" aria-label="Salas" className="gf-win"
        style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {!embedded && (
          <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
            <h2 className="gf-title">Salas</h2>
            {onClose && <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar Salas" title="Cerrar"><CloseGlyph /></button>}
          </div>
        )}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-x pan-y", padding: `0 ${pad}px 24px`, WebkitOverflowScrolling: "touch" }}>
          {showSalas ? <SalasTab /> : <p style={{ color: "var(--gf-ink2)", margin: "24px 4px" }}>Las salas no están disponibles ahora.</p>}
        </div>
      </section>
    );
  }

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={EXPLORE_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Explorar" className="gf-win"
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {!embedded && (
        <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
          <h2 className="gf-title">Explorar</h2>
          {onClose && <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar Explorar" title="Cerrar"><CloseGlyph /></button>}
        </div>
      )}

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-x pan-y", padding: `0 ${pad}px 24px`, WebkitOverflowScrolling: "touch" }}>
        <div style={{ height: 14 }} />
        {!search && <label className="gf-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4.5 4.5" /></svg>
          <input value={q} onChange={e => setQ(e.target.value)} maxLength={40} placeholder="Buscar @usuario o nombre" aria-label="Buscar cards" />
          {q && <button type="button" className="gf-link" onClick={() => setQ("")} aria-label="Borrar búsqueda">Borrar</button>}
        </label>}
        {query ? (
          <div className="gf-group" style={{ marginTop: 12, padding: "0 12px" }}>
            {hits === null && <p style={{ color: "var(--gf-ink3)", margin: 0, padding: "12px 0" }}>Buscando…</p>}
            {hits && hits.length === 0 && <p style={{ color: "var(--gf-ink2)", margin: 0, padding: "12px 0" }}>No hay cards con “{q.trim()}”.</p>}
            {hits && hits.map(h => (
              <a key={h.handle} href={`/${h.handle}`} onClick={e => { if (peekClick(e, { handle: h.handle, name: h.name, photo: h.photo })) return; leaving(); }} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "0.5px solid var(--gf-hair)", color: "var(--gf-ink)", textDecoration: "none" }}>
                <span style={{ width: 46, height: 46, borderRadius: 23, background: h.bg, flex: "none", overflow: "hidden", display: "grid", placeItems: "center" }}>
                  {h.photo && <img src={avatarSrc(h.photo)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", font: `600 15px ${font}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">{h.name}</span>
                  <span style={{ font: `400 13px ${font}`, color: "var(--gf-ink3)" }}>@{h.handle}</span>
                </span>
              </a>
            ))}
          </div>
        ) : (
          <>
            <div role="tablist" aria-label="Qué explorar" className="gf-seg" style={{ margin: "12px 0 4px" }}>
              {(salasTab ? [["cards", "Cards"], ["salas", "Salas"], ["stickers", "Stickers"]] as const : [["cards", "Cards"], ["stickers", "Stickers"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={part === k} onClick={() => { setPart(k); if (k === "salas") track("explore_salas"); }} style={{ flex: 1, height: 32, font: `600 14px ${font}` }}>{l}</button>
              ))}
            </div>
            {part === "salas" && salasTab ? <SalasTab /> : part === "stickers" ? <div style={{ marginTop: 12 }}><StickerWall dock={dock} /></div> : <>
            {viewer && sc.list && (
              <>
                {/* MyLand OS (Etapa 4a): a compact row above the grid — the grid leads. */}
                <div className="gf-foot" style={{ justifyContent: "space-between", margin: "12px 4px 6px" }}>
                  <span>Tus favoritos{favs.length ? ` · ${favs.length}` : ""}</span>
                  {favs.length > 0 && (
                    <button type="button" className="gf-link" onClick={() => setEditFavs(v => !v)} aria-expanded={editFavs}>
                      {editFavs ? "Listo" : "Editar"}
                    </button>)}
                </div>
                {editFavs ? (
                  <div className="gf-group" style={{ padding: "4px 12px" }}>
                    {sc.list.map(s => (
                      <div key={s.userId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", opacity: s.hidden ? .5 : 1 }}>
                        <span style={{ width: 32, height: 32, borderRadius: 16, overflow: "hidden", background: s.bg, flex: "none" }}>
                          {s.photo && <img src={avatarSrc(s.photo)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </span>
                        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{s.handle}</span>
                        <button type="button" className="gf-chip" onClick={() => sc.setFlags(s.userId, { pinned: !s.pinned })} aria-pressed={s.pinned}>{s.pinned ? "Fijado" : "Fijar"}</button>
                        <button type="button" className="gf-chip" onClick={() => sc.setFlags(s.userId, { hidden: !s.hidden })} aria-pressed={!s.hidden}>{s.hidden ? "Oculto" : "Visible"}</button>
                      </div>
                    ))}
                  </div>
                ) : favs.length ? (
                  <HRow label="Tus favoritos">
                    {favs.map(s => <FavAvatar key={s.userId} s={s} changed={changed.has(s.userId)} onOpen={x => { track("explore_card", { tab: "fav" }); markSeen(x); leaving(); }} />)}
                  </HRow>
                ) : (
                  <p style={{ margin: "0 4px", color: "var(--gf-ink3)", font: `400 13px ${font}` }}>Toca el corazón de una card y aparece acá.</p>
                )}
              </>
            )}
            <VerifyExploreNotice />
            <div role="tablist" aria-label="Ordenar cards" style={{ margin: "12px 0" }}>
              <HRow gap={2} pills>
                {EXPLORE_TABS.map(t => (
                  <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { if (t.id !== tab) { setTab(t.id); track("explore_tab", { tab: t.id }); if (t.id === "vivo") track("live_open"); } }}>{t.id === "vivo" && <span className="gf-gem" aria-hidden style={{ width: 7, height: 7 }} />}{t.label}</button>
                ))}
              </HRow>
            </div>
            {items === null ? (
              <div style={{ display: "grid", gridTemplateColumns: gridCols, gap: 10 }}>
                {Array.from({ length: 12 }, (_, i) => <SkelCard key={i} />)}
              </div>
            ) : items.length === 0 && failed ? (
              <button type="button" className="gf-btn gf-btn--pill" onClick={() => { setItems(null); load(tab, 0); }} style={{ width: "100%" }}>No se pudieron cargar. Reintentar</button>
            ) : items.length === 0 ? (
              <p style={{ color: "var(--gf-ink2)", margin: "4px" }}>{tab === "vivo" ? "Nadie en vivo ahora. Vuelve en un rato." : "Todavía no hay cards acá."}</p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: gridCols, gap: 10 }}>
                {items.map((it, i) => <ExploreThumb key={it.userId} item={it} canFavorite={!!viewer} onFavorite={toggleFavorite} onOpen={() => { track("explore_card", { tab, pos: i }); leaving(); }} />)}
              </div>
            )}
            <div ref={endRef} aria-hidden style={{ height: 1 }} />
            {items && items.length > 0 && failed && (
              <button type="button" className="gf-btn gf-btn--pill" onClick={() => { setLoadingMore(true); load(tab, items.length); }}
                style={{ width: "100%", marginTop: 12 }}>Reintentar</button>
            )}
            {loadingMore && <SkelMore />}
            </>}
          </>
        )}
      </div>
    </section>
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
              {s.photo && <img src={avatarSrc(s.photo)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
            </span>
          ))}
        </span>
      )}
      {anyChanged && <span aria-hidden className="gf-gem" style={{ margin: "0 6px 0 2px" }} />}
    </button>
  );
}
