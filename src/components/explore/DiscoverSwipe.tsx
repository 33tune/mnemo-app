"use client";
/**
 * myLand v6 (2026-12-07, handoff 4a): Descubrir — one room per screen, swiping up without end.
 * The picture is the card over its room (explore_cards.thumb), shown whole over a blurred copy of itself.
 * Right column (thumb's reach): the avatar (+ = favorito), the heart with its count, the wall, Enviar.
 * Bottom left: @usuario + a tag (NUEVA / EN VIVO / PRO) + one line.
 * Only the page on screen ±2 mounts its picture; the next two are preloaded. Paged with offset like Explorar.
 * 2026-12-07: secondary — Descubrir opens the grid (Explorar); its «Deslizar» button opens this.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { ExploreItem } from "./ExploreThumb";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import { useShortcuts } from "@/hooks/useShortcuts";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { track } from "@/lib/track";
import { timeAgo } from "@/lib/comments";
import { formatViewCount } from "@/lib/profileCardLayout";
import { proList } from "@/lib/pro";
import { copyText } from "@/components/nav/Home";
import { V6Icon } from "@/components/v6/icons";

type DTab = "para" | "nuevas" | "vivo";
const TABS: { id: DTab; label: string }[] = [{ id: "para", label: "Para ti" }, { id: "nuevas", label: "Nuevas" }, { id: "vivo", label: "En vivo" }];
const PAGE = 10;

/** Gives / takes a favorite (the same writes as Explorar). Returns false when it failed. */
export async function setFavorite(viewer: string, userId: string, on: boolean): Promise<boolean> {
  const sb = createClient();
  const { error } = on
    ? await sb.from("favorites").insert({ user_id: viewer, target_user_id: userId })
    : await sb.from("favorites").delete().eq("user_id", viewer).eq("target_user_id", userId);
  if (error && !(on && error.code === "23505")) { if (on && isVerifyError(error)) requestVerify(); return false; }
  return true;
}

export default function DiscoverSwipe({ bottom = 0, onGrid }: { bottom?: number; onGrid: () => void }) {
  const viewer = useViewerId();
  const sc = useShortcuts(!!viewer);
  const [tab, setTab] = useState<DTab>("para");
  const [items, setItems] = useState<ExploreItem[] | null>(null);
  const [more, setMore] = useState(true);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const loading = useRef(false);
  const seed = useRef(Math.random().toString(36).slice(2, 12));
  const req = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);

  const load = useCallback(async (t: DTab, offset: number) => {
    if (loading.current && offset) return;
    loading.current = true;
    const id = ++req.current;
    setFailed(false);
    try {
      const [r, pros] = await Promise.all([fetch(`/api/explore?tab=${t}&offset=${offset}&limit=${PAGE}&seed=${seed.current}`), proList().catch(() => new Map())]);
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json() as { items?: ExploreItem[]; more?: boolean };
      if (id !== req.current) return;
      const got = (j.items ?? []).map(x => (pros.has(x.userId) ? { ...x, pro: pros.get(x.userId)!.tier } : x));
      setItems(prev => {
        if (!offset) return got;
        const seen = new Set((prev ?? []).map(x => x.userId));
        return [...(prev ?? []), ...got.filter(x => !seen.has(x.userId))];
      });
      setMore(!!j.more);
    } catch {
      if (id === req.current) { setFailed(true); if (!offset) setItems(prev => prev ?? []); }
    } finally { if (id === req.current) loading.current = false; }
  }, []);
  useEffect(() => {
    setItems(null); setIndex(0); setMore(true);
    if (scroller.current) scroller.current.scrollTop = 0;
    void load(tab, 0);
  }, [tab, load]);

  // Which page is on screen (snap): the scroll position over one page's height.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; const h = el.clientHeight || 1; setIndex(Math.round(el.scrollTop / h)); });
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => { el.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  // The next page loads 3 rooms before the end.
  useEffect(() => {
    if (items && more && !failed && index >= items.length - 3) void load(tab, items.length);
  }, [index, items, more, failed, tab, load]);
  // A room watched for 1 s counts as seen (track "discover_view").
  useEffect(() => {
    const it = items?.[index];
    if (!it) return;
    const t = window.setTimeout(() => track("explore_card", { from: "discover", seen: true, tab, pos: index }), 1000);
    return () => window.clearTimeout(t);
  }, [index, items, tab]);
  // Preload the next two pictures.
  useEffect(() => {
    for (const next of [items?.[index + 1], items?.[index + 2]]) {
      if (next?.thumb) { const im = new Image(); im.decoding = "async"; im.src = next.thumb; }
    }
  }, [index, items]);
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const mark = (set: typeof setLoaded, id: string) => set(s => (s.has(id) ? s : new Set(s).add(id)));

  const toggleFav = useCallback(async (it: ExploreItem) => {
    if (!viewer) { window.location.href = `/login?next=${encodeURIComponent("/dashboard?tab=descubrir")}`; return; }
    const next = !it.favorite;
    const patch = (on: boolean) => setItems(l => l?.map(x => (x.userId === it.userId ? { ...x, favorite: on, favs: Math.max(0, (x.favs ?? 0) + (on ? 1 : -1)) } : x)) ?? l);
    patch(next);
    track(next ? "favorite_add" : "favorite_remove", { from: "discover" });
    if (!(await setFavorite(viewer, it.userId, next))) { patch(!next); return; }
    sc.reload(true);
  }, [viewer, sc]);

  const share = async (it: ExploreItem) => {
    const url = `https://www.myland.lol/${it.handle}`;
    track("share_copy_link", { from: "discover" });
    try { if (navigator.share) { await navigator.share({ url, title: `@${it.handle} en myLand` }); return; } } catch { return; }
    await copyText(url);
    setCopied(it.userId); window.setTimeout(() => setCopied(null), 1600);
  };
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <div className="v6 v6-discover" data-mnemo-ui="" data-export-skip="" role="region" aria-label="Descubrir"
      style={{ position: "fixed", inset: 0, bottom: 0, zIndex: 2147481050, background: "#000" }}>
      <div ref={scroller} className="v6-discover__pages" aria-live="polite">
        {items === null && <div className="v6-discover__page"><div className="v6-skel" style={{ position: "absolute", inset: 0, borderRadius: 0, opacity: 0.4 }} /></div>}
        {items && items.length === 0 && (
          <div className="v6-discover__page" style={{ display: "grid", placeItems: "center", color: "#fff", textAlign: "center", padding: 24 }}>
            {failed
              ? <button type="button" className="v6-btn v6-gel v6-press v6-btn--lg" onClick={() => { setItems(null); void load(tab, 0); }}>No se pudo cargar. Reintentar</button>
              : <span style={{ font: "600 15px var(--v6-font)", opacity: 0.8 }}>{tab === "vivo" ? "Nadie en vivo ahora. Vuelve en un rato." : "Todavía no hay salas acá."}</span>}
          </div>
        )}
        {items?.map((it, i) => {
          const near = Math.abs(i - index) <= 2;
          const bad = broken.has(it.userId) || !it.thumb;
          const tag = it.live ? "EN VIVO" : it.isNew ? "NUEVA" : it.pro ? (it.pro === "founder" ? "FUNDADOR" : "PRO") : null;
          const line = it.live ? "En línea ahora" : it.createdAt && it.isNew ? `Nueva en myLand · ${timeAgo(it.createdAt)}` : it.name !== it.handle ? it.name : "";
          return (
            <section key={it.userId} className="v6-discover__page" aria-label={`@${it.handle}`}>
              {near && (<>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {!bad && <img src={it.thumb} alt="" aria-hidden className="v6-discover__blur" decoding="async" />}
                <a href={`/${it.handle}`} onClick={() => track("explore_card", { from: "discover", open: true, pos: i })} className="v6-discover__shot" aria-label={`Ver la sala de @${it.handle}`}>
                  {!loaded.has(it.userId) && !bad && <span className="v6-skel v6-discover__ph" aria-hidden />}
                  {bad
                    ? <span className="v6-discover__miss" data-no-i18n="">@{it.handle}</span>
                    : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.thumb} alt={`Sala de @${it.handle} en myLand`} decoding="async" draggable={false}
                        {...(i === 0 ? { fetchPriority: "high" as const } : {})}
                        style={loaded.has(it.userId) ? undefined : { opacity: 0 }}
                        onLoad={() => mark(setLoaded, it.userId)}
                        onError={() => mark(setBroken, it.userId)} />
                    )}
                </a>
                <div className="v6-discover__shade" aria-hidden />
                <div className="v6-discover__side" style={{ bottom: `calc(${bottom + 24}px + env(safe-area-inset-bottom, 0px))` }}>
                  <span className="v6-discover__avatar">
                    <a href={`/${it.handle}`} className="v6-press" aria-label={`Ver la sala de @${it.handle}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={it.thumb} alt="" draggable={false} />
                    </a>
                    {!it.favorite && it.userId !== viewer && (
                      <button type="button" className="v6-discover__plus" aria-label={`Agregar a @${it.handle} a favoritos`} onClick={() => void toggleFav(it)}>
                        <V6Icon name="plus" size={12} stroke={3} />
                      </button>
                    )}
                  </span>
                  {it.userId !== viewer && (
                    <button type="button" className="v6-discover__act v6-press" aria-pressed={it.favorite} data-on={it.favorite || undefined}
                      aria-label={it.favorite ? `Sacar a @${it.handle} de favoritos` : `Agregar a @${it.handle} a favoritos`} onClick={() => void toggleFav(it)}>
                      <span className="v6-discover__round"><V6Icon name="heart" size={24} fill={it.favorite} /></span>
                      <span data-no-i18n="">{formatViewCount(it.favs ?? 0)}</span>
                    </button>
                  )}
                  <a href={`/${it.handle}?muro=1`} className="v6-discover__act v6-press" aria-label={`Ver el muro de @${it.handle}`}>
                    <span className="v6-discover__round"><V6Icon name="message" size={22} /></span>
                    <span>Muro</span>
                  </a>
                  <button type="button" className="v6-discover__act v6-press" aria-label={`Enviar la sala de @${it.handle}`} onClick={() => void share(it)}>
                    <span className="v6-discover__round"><V6Icon name={copied === it.userId ? "check" : "share"} size={22} /></span>
                    <span>{copied === it.userId ? "Copiado" : "Enviar"}</span>
                  </button>
                </div>
                <div className="v6-discover__info" style={{ bottom: `calc(${bottom + 22}px + env(safe-area-inset-bottom, 0px))` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <a href={`/${it.handle}`} data-no-i18n="" className="v6-discover__handle">@{it.handle}</a>
                    {tag && <span className={`v6-discover__tag${it.live ? " v6-discover__tag--live" : ""}`}>{tag}</span>}
                  </div>
                  {line && <span className="v6-discover__line" data-no-i18n={line === it.name ? "" : undefined}>{line}</span>}
                </div>
              </>)}
            </section>
          );
        })}
        {items && items.length > 0 && failed && (
          <div className="v6-discover__page" style={{ display: "grid", placeItems: "center" }}>
            <button type="button" className="v6-btn v6-gel v6-press v6-btn--lg" onClick={() => void load(tab, items.length)}>Reintentar</button>
          </div>
        )}
      </div>
      <div className="v6-discover__top">
        <div className="v6-discover__seg" role="tablist" aria-label="Qué descubrir">
          {TABS.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { if (t.id !== tab) { setTab(t.id); track("explore_tab", { from: "discover", tab: t.id }); } }}>
              {t.id === "vivo" && <span className="v6-gem" aria-hidden />}{t.label}
            </button>
          ))}
        </div>
        <button type="button" className="v6-discover__grid v6-press" onClick={onGrid} aria-label="Explorar en cuadrícula y buscar">
          <V6Icon name="grid" size={20} />
        </button>
      </div>
    </div>
  );
}
