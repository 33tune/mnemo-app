"use client";
/**
 * Explorar › Stickers (2026-11-28, aprobado por el usuario con la maqueta):
 * the stickers people put on their cards, each at its own size on a
 * transparent background (no frame, no checkerboard — the user's call), who
 * made it and how many reposted it. Tap = the resource viewer; a long press
 * reposts it right away. GIF / animated WebP stickers play (modern phones do).
 */
import { SkelMore } from "@/components/ui/Skeleton";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { STICKER_TABS, mergeStickers, type StickerItem, type StickerTab } from "@/lib/stickerWall";
import { ResourceViewer, type ResourceTarget } from "@/components/wall/Resources";
import { toggleResourceRepost } from "@/hooks/useResources";
import { fragSrc } from "@/components/feed/Fragments";
import { useViewerId } from "@/lib/viewer";
import { track } from "@/lib/track";
import HRow from "./HRow";
import { avatarSrc } from "@/lib/thumbImages";

const font = "var(--gf-font)";

export default function StickerWall({ dock }: { dock: boolean }) {
  const viewer = useViewerId();
  const [tab, setTab] = useState<StickerTab>("para");
  const [items, setItems] = useState<StickerItem[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<ResourceTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const seed = useRef(Math.random());
  const req = useRef(0);

  const load = useCallback(async (t: StickerTab, offset: number) => {
    const id = ++req.current;
    setBusy(true); setFailed(false);
    try {
      const r = await fetch(`/api/stickers?tab=${t}&offset=${offset}&seed=${seed.current}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json() as { items: StickerItem[]; more: boolean };
      if (id !== req.current) return;
      setItems(prev => (offset ? mergeStickers(prev ?? [], j.items) : j.items));
      setMore(!!j.more);
    } catch { if (id === req.current) { setFailed(true); setItems(prev => prev ?? []); } }
    finally { if (id === req.current) setBusy(false); }
  }, []);
  useEffect(() => { setItems(null); load(tab, 0); }, [tab, load]);

  const endRef = useRef<HTMLDivElement>(null);
  const st = useRef({ more, busy, failed, n: 0, tab });
  st.current = { more, busy, failed, n: items?.length ?? 0, tab };
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const s = st.current;
      if (e.isIntersecting && s.more && !s.busy && !s.failed && s.n) load(s.tab, s.n);
    }, { rootMargin: "700px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, items === null]);

  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(t => (t === m ? null : t)), 1800); };
  const quickRepost = async (it: StickerItem) => {
    if (!viewer) { say("Inicia sesión para repostear"); return; }
    if (viewer === it.ownerId) { say("Ya está en tu card"); return; }
    const r = await toggleResourceRepost(it.ownerId, it.key, it.src);
    if (typeof r === "string") { say(r); return; }
    setItems(list => list?.map(x => (x.ownerId === it.ownerId && x.key === it.key ? { ...x, reposts: r.n } : x)) ?? list);
    say(r.reposted ? "Reposteado" : "Quitaste el repost");
    track("sticker_repost", { quick: true });
  };

  const cols = dock ? 3 : 2;
  return (
    <>
      <div role="tablist" aria-label="Ordenar stickers" style={{ marginBottom: 12 }}>
        <HRow gap={2} pills>
          {STICKER_TABS.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { if (t.id !== tab) { setTab(t.id); track("sticker_tab", { tab: t.id }); } }}>{t.label}</button>
          ))}
        </HRow>
      </div>
      {items === null ? (
        <div style={{ columns: cols, columnGap: 10 }}>
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="gf-skel" style={{ height: [150, 200, 170][i % 3], borderRadius: 16, marginBottom: 10, breakInside: "avoid" }} />)}
        </div>
      ) : items.length === 0 ? (
        failed
          ? <button type="button" className="gf-btn gf-btn--pill" onClick={() => { setItems(null); load(tab, 0); }} style={{ width: "100%" }}>No se pudieron cargar. Reintentar</button>
          : <p style={{ color: "var(--gf-ink2)", margin: 4 }}>Todavía no hay stickers acá.</p>
      ) : (
        <div style={{ columns: cols, columnGap: 10 }}>
          {items.map((it, i) => <Tile key={`${it.ownerId}:${it.key}`} it={it} onOpen={() => { setOpen({ ownerId: it.ownerId, ownerHandle: it.ownerHandle, owner: it.owner, key: it.key, src: it.src }); track("resource_open", { from: "stickers", tab, pos: i }); }} onHold={() => quickRepost(it)} />)}
        </div>
      )}
      <div ref={endRef} aria-hidden style={{ height: 1 }} />
      {busy && !!items?.length && <SkelMore />}
      {toast && <div role="status" style={{ position: "sticky", bottom: 12, margin: "0 auto", width: "fit-content", padding: "8px 16px", borderRadius: 999, background: "var(--gf-gel-lima)", color: "var(--gf-lima-ink)", font: `700 13px ${font}`, boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}>{toast}</div>}
      {open && <ResourceViewer target={open} accent="#F5F5F7" onClose={() => setOpen(null)} />}
    </>
  );
}

function Tile({ it, onOpen, onHold }: { it: StickerItem; onOpen: () => void; onHold: () => void }) {
  const hold = useRef<{ t: number; fired: boolean } | null>(null);
  const start = () => { hold.current = { t: window.setTimeout(() => { if (hold.current) { hold.current.fired = true; navigator.vibrate?.(12); onHold(); } }, 520), fired: false }; };
  const end = () => { if (hold.current) window.clearTimeout(hold.current.t); };
  return (
    <div className="gf-group" style={{ breakInside: "avoid", marginBottom: 10, borderRadius: 16, overflow: "hidden" }}>
      <button type="button" aria-label={`Sticker de @${it.ownerHandle}`}
        onPointerDown={start} onPointerUp={end} onPointerLeave={end} onPointerCancel={end} onContextMenu={e => e.preventDefault()}
        onClick={() => { if (hold.current?.fired) { hold.current = null; return; } onOpen(); }}
        style={{ position: "relative", display: "grid", placeItems: "center", width: "100%", padding: "16px 12px", border: "none", background: "transparent", cursor: "pointer", WebkitTouchCallout: "none", userSelect: "none" }}>
        {it.fresh && <span style={{ position: "absolute", top: 8, left: 8, padding: "3px 7px", borderRadius: 999, background: "var(--gf-gel-lima)", color: "var(--gf-lima-ink)", font: `800 10px ${font}`, letterSpacing: ".04em" }}>NUEVO</span>}
        <img src={fragSrc(it.src, 360)} alt="" loading="lazy" draggable={false} style={{ maxWidth: "100%", maxHeight: 190, objectFit: "contain", display: "block" }} />
      </button>
      <a href={`/${it.ownerHandle}`} style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 10px 9px", color: "var(--gf-ink2)", textDecoration: "none", font: `600 12px ${font}`, minWidth: 0 }}>
        <span style={{ width: 20, height: 20, borderRadius: 10, overflow: "hidden", flex: "none", background: it.owner?.bg ?? "#222" }}>
          {it.owner?.photo && <img src={avatarSrc(it.owner.photo)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
        </span>
        <span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{it.ownerHandle}</span>
        {it.reposts > 0 && (
          <span aria-label={`${it.reposts} reposts`} style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 3, color: "var(--gf-ink3)", flex: "none" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>
            {it.reposts}
          </span>
        )}
      </a>
    </div>
  );
}
