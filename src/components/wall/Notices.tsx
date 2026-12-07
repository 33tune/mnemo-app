"use client";
/**
 * myLand v6 (2026-12-07, handoff 7c): Avisos — its own screen (from the bell in Inicio and from Tú) and the
 * wall's Avisos tab. Filters (Todo · Muro · Me gusta · Favoritos), sections (Hoy · Esta semana · Antes), likes on
 * the same post grouped («@a, @b y 3 más»), a blue dot on what is new since the last visit, and the actions right
 * on the row: Responder (opens that wall) and Agregar (a favorite back).
 */
import React, { useMemo, useRef, useState } from "react";
import { useActivity } from "@/hooks/useWall";
import type { ActivityItem } from "@/lib/wall";
import { hexAlpha, timeAgo } from "@/lib/comments";
import { useViewerId } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { Avatar } from "./WallParts";
import { thumbOf } from "./Resources";
import { NavBar, BackButton, Empty, GEL } from "@/components/v6/ui";
import { V6Icon, type V6IconName } from "@/components/v6/icons";
import { DOCK_H } from "@/components/nav/Dock";

type Filter = "all" | "wall" | "likes" | "favs";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todo" }, { id: "wall", label: "Muro" }, { id: "likes", label: "Me gusta" }, { id: "favs", label: "Favoritos" },
];
const isLike = (k: ActivityItem["kind"]) => k === "like" || k === "rlike";
const inFilter = (f: Filter, k: ActivityItem["kind"]) =>
  f === "all" || (f === "likes" ? isLike(k) : f === "favs" ? k === "favorite" : !isLike(k) && k !== "favorite");

interface Row { key: string; item: ActivityItem; actors: ActivityItem["actor"][]; fresh: boolean }

/** Groups likes on the same post (and on the same fragment) into one row. Items come newest first. */
export function groupNotices(items: ActivityItem[], freshCount: number): Row[] {
  const rows: Row[] = [];
  const byPost = new Map<string, Row>();
  items.forEach((it, i) => {
    const fresh = i < freshCount;
    if (isLike(it.kind)) {
      const k = `${it.kind}:${it.postId}:${it.src ?? ""}`;
      const row = byPost.get(k);
      if (row) {
        if (!row.actors.some(a => a.id === it.actor.id)) row.actors.push(it.actor);
        row.fresh = row.fresh || fresh;
        return;
      }
      const r: Row = { key: `${k}:${i}`, item: it, actors: [it.actor], fresh };
      byPost.set(k, r); rows.push(r);
      return;
    }
    rows.push({ key: `${it.postId}-${it.kind}-${i}`, item: it, actors: [it.actor], fresh });
  });
  return rows;
}

function sectionOf(at: string, now = Date.now()): "Hoy" | "Esta semana" | "Antes" {
  const t = new Date(at).getTime();
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (t >= start.getTime()) return "Hoy";
  if (t >= start.getTime() - 6 * 86400_000) return "Esta semana";
  return "Antes";
}

function names(actors: ActivityItem["actor"][]): string {
  const h = actors.map(a => (a.handle ? `@${a.handle}` : "alguien"));
  if (h.length === 1) return h[0];
  if (h.length === 2) return `${h[0]} y ${h[1]}`;
  return `${h[0]}, ${h[1]} y ${h.length - 2} más`;
}

function line(r: Row): string {
  const it = r.item;
  switch (it.kind) {
    case "wall": return `escribió en tu muro: ${it.body}`;
    case "reply": return `te respondió: ${it.body}`;
    case "like": return `le gustó tu post: ${it.body}`;
    case "rlike": return "le gustó tu fragmento";
    case "favorite": return "te dio favorito";
    case "repost": return it.src ? "reposteó tu fragmento" : `reposteó: ${it.body}`;
    case "rcomment": return `comentó tu fragmento: ${it.body}`;
  }
}
const ICON: Record<ActivityItem["kind"], { icon: V6IconName; bg: string }> = {
  wall: { icon: "message", bg: "#3D8BEB" }, reply: { icon: "reply", bg: "#3D8BEB" }, rcomment: { icon: "message", bg: "#3D8BEB" },
  like: { icon: "heart", bg: "#E2367F" }, rlike: { icon: "heart", bg: "#E2367F" },
  favorite: { icon: "star", bg: "#E8A317" }, repost: { icon: "repeat", bg: "#2FA84F" },
};

function hrefOf(it: ActivityItem): string | undefined {
  if (it.kind === "favorite") return it.actor.handle ? `/${it.actor.handle}` : undefined;
  if (it.src) return it.wallHandle ? `/${it.wallHandle}?muro=recursos` : undefined;
  return it.wallHandle ? `/${it.wallHandle}?muro=1` : undefined;
}

function FavBack({ userId, mutual }: { userId: string; mutual?: boolean }) {
  const viewer = useViewerId();
  const [done, setDone] = useState(!!mutual);
  if (!viewer || !userId) return null;
  return (
    <button type="button" disabled={done} aria-pressed={done}
      onClick={e => {
        e.preventDefault(); e.stopPropagation(); setDone(true); track("favorite_add", { from: "notice" });
        createClient().from("favorites").insert({ user_id: viewer, target_user_id: userId }).then(({ error }) => { if (error && error.code !== "23505") { setDone(false); if (isVerifyError(error)) requestVerify(); } });
      }}
      className={`v6-btn ${done ? "v6-gel2" : "v6-gel"} v6-press`} style={{ height: 28, padding: "0 11px", fontSize: 12.5, cursor: done ? "default" : "pointer" }}>
      {done ? <><V6Icon name="check" size={13} />Agregado</> : <><V6Icon name="plus" size={13} />Agregar</>}
    </button>
  );
}

/**
 * The list itself. `ink` = the wall's text color when it lives inside the wall; without it, the v6 screen colors.
 * `unread` = how many were new when it opened (they get the blue dot until «Leído»).
 */
export function NoticesList({ ink, newTab, onResources, unread = 0 }: { ink?: string; newTab?: boolean; onResources?: () => void; unread?: number }) {
  const a = useActivity(true);
  const [filter, setFilter] = useState<Filter>("all");
  // What was new when the list opened (loading marks everything seen on the server).
  const freshAtOpen = useRef(unread);
  if (unread > freshAtOpen.current && !a.loaded) freshAtOpen.current = unread;
  const [read, setRead] = useState(false);
  const rows = useMemo(() => groupNotices(a.items.filter(it => inFilter(filter, it.kind)), 0), [a.items, filter]);
  // The fresh mark is decided on the full list (newest first), then carried by key.
  const freshKeys = useMemo(() => {
    const all = groupNotices(a.items, read ? 0 : freshAtOpen.current);
    const s = new Set<string>();
    all.forEach(r => { if (r.fresh) s.add(`${r.item.kind}:${r.item.postId}:${r.item.at}`); });
    return s;
  }, [a.items, read]);
  const color = ink ?? "var(--v6-ink)";
  const dim = ink ? hexAlpha(ink, 0.62) : "var(--v6-ink3)";
  const line1 = ink ? hexAlpha(ink, 0.1) : "var(--v6-sep)";
  let lastSection = "";
  const anyFresh = freshKeys.size > 0;

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", color }}>
      <div className="v6" style={{ flex: "none", display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", color }}>
        <div className="v6-chips" style={{ flex: 1 }} role="tablist" aria-label="Filtrar avisos">
          {FILTERS.map(f => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className="v6-chip v6-chip--sm" onClick={() => setFilter(f.id)}
              style={ink ? { background: filter === f.id ? hexAlpha(ink, 0.9) : hexAlpha(ink, 0.1), color: filter === f.id ? "#000" : ink } : undefined}>
              {f.label}
            </button>
          ))}
        </div>
        {anyFresh && (
          <button type="button" className="v6-press" onClick={() => setRead(true)}
            style={{ flex: "none", border: "none", background: "none", color: ink ? color : "var(--v6-blue)", font: "650 13px var(--v6-font)", cursor: "pointer" }}>
            Leído
          </button>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "0 6px 12px" }}>
        {!a.loaded && [0, 1, 2, 3, 4].map(i => <div key={i} className="v6-skel" style={{ height: 52, margin: "8px 8px", opacity: ink ? 0.5 : 1 }} />)}
        {a.loaded && rows.length === 0 && (
          ink
            ? <div style={{ display: "grid", placeItems: "center", gap: 8, padding: "56px 16px", color: dim, textAlign: "center" }}><V6Icon name="bell" size={28} /><span style={{ fontSize: 13 }}>No hay avisos todavía</span></div>
            : <Empty icon="bell" bg={GEL.pink} title="No hay avisos todavía" text="Cuando alguien escriba en tu muro, le guste un post tuyo o te dé favorito, aparece acá." />
        )}
        {rows.map(r => {
          const it = r.item;
          const sec = sectionOf(it.at);
          const head = sec !== lastSection ? (lastSection = sec) : null;
          const fresh = freshKeys.has(`${it.kind}:${it.postId}:${it.at}`);
          const href = hrefOf(it);
          const ic = ICON[it.kind];
          const canReply = it.kind === "wall" || it.kind === "reply";
          return (
            <React.Fragment key={r.key}>
              {head && <div className="v6-label" style={{ padding: "14px 10px 4px", color: dim }}>{head}</div>}
              <a href={href} target={newTab && !it.src ? "_blank" : undefined} rel="noreferrer"
                onClick={it.src && onResources ? e => { e.preventDefault(); onResources(); } : undefined}
                aria-label={`${names(r.actors)} · ${line(r)}`}
                style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, padding: "9px 8px 9px 14px", borderRadius: 12, color, textDecoration: "none",
                  borderBottom: `0.5px solid ${line1}` }}>
                {fresh && <span aria-label="Nuevo" style={{ position: "absolute", left: 3, top: "50%", width: 7, height: 7, marginTop: -3.5, borderRadius: 4, background: "#3D8BEB" }} />}
                <span style={{ position: "relative", flex: "none" }}>
                  <Avatar a={r.actors[0]} size={40} />
                  <span aria-hidden style={{ position: "absolute", right: -4, bottom: -4, width: 19, height: 19, borderRadius: 10, display: "grid", placeItems: "center",
                    background: ic.bg, color: "#fff", boxShadow: "0 0 0 2px rgba(0,0,0,.35)" }}><V6Icon name={ic.icon} size={11} stroke={2.4} /></span>
                </span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                  <span style={{ font: "500 13.5px/1.3 var(--v6-font)", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                    <b data-no-i18n="" style={{ fontWeight: 700 }}>{names(r.actors)}</b>{" "}
                    <span data-no-i18n={it.kind === "favorite" || it.kind === "rlike" || (it.kind === "repost" && it.src) ? undefined : ""}>{line(r)}</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, font: "500 12px var(--v6-font)", color: dim }}>
                    {timeAgo(it.at)}
                    {canReply && href && <span style={{ color: ink ? color : "var(--v6-blue)", fontWeight: 650 }}>Responder</span>}
                  </span>
                </span>
                {it.src && <img src={thumbOf(it.src, 96)} alt="" width={40} height={40} draggable={false} style={{ flex: "none", width: 40, height: 40, borderRadius: 8, objectFit: "cover" }} />}
                {it.kind === "favorite" && <FavBack userId={it.actor.id} mutual={it.mutual} />}
              </a>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

/** Avisos as a screen of its own (phone): from the bell in Inicio and from Tú. */
export function NoticesScreen({ onBack, backLabel = "Inicio", unread }: { onBack: () => void; backLabel?: string; unread: number }) {
  return (
    <div className="v6 v6-screen" data-mnemo-ui="" data-export-skip="" role="region" aria-label="Avisos" style={{ bottom: 0, zIndex: 2147481050 }}>
      <NavBar safe left={<BackButton label={backLabel} onClick={onBack} />} title="Avisos" />
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", paddingBottom: `calc(${DOCK_H}px + env(safe-area-inset-bottom, 0px))` }}>
        <NoticesList unread={unread} />
      </div>
    </div>
  );
}
