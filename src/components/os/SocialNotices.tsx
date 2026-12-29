"use client";
/**
 * Pocket OS (2026-12-14): Avisos live in Social (the bell of Social's bar opens them in place), no longer on the back
 * of the card. Same data as before (`useActivity` → /api/activity, marks them seen; the unread number is the shared
 * 5-min poll of `useUnreadActivity`), the same «Agregar» back for favorites, the same links. New: filter chips
 * (Todo / Muro y respuestas / Likes / Favoritos) and «Marcar como vistos», as in the approved prototype.
 * 2026-12-26: «te mencionó», and an aviso about a post opens that post here (NoticePost).
 */
import React, { useMemo, useState } from "react";
import { useActivity, markActivitySeen } from "@/hooks/useWall";
import { HeartIcon, CommentIcon } from "@/components/canvas/StatsRow";
import { Avatar, BellIcon, ReplyArrow } from "@/components/wall/WallParts";
import { RepostIcon, thumbOf } from "@/components/wall/Resources";
import { timeAgo } from "@/lib/comments";
import type { ActivityItem } from "@/lib/wall";
import { useViewerId } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { useBlocks } from "@/lib/blocks";
import { NoticePost, type NoticeDemo } from "@/components/post/NoticePost";
import { isVerifyError, requestVerify } from "@/lib/verify";
import SideScroll from "@/components/ui/SideScroll";
import { SHELL_ICON } from "./shellLogic";

export type NoticeFilter = "todo" | "muro" | "likes" | "favs";
export const NOTICE_FILTERS: [NoticeFilter, string][] = [["todo", "Todo"], ["muro", "Muro y respuestas"], ["likes", "Likes"], ["favs", "Favoritos"]];

const LIKES = new Set<ActivityItem["kind"]>(["like", "rlike", "repost"]);
/** Which chip an aviso belongs to (pure; tested). */
export function noticeMatches(kind: ActivityItem["kind"], f: NoticeFilter): boolean {
  if (f === "todo") return true;
  if (f === "favs") return kind === "favorite";
  if (f === "likes") return LIKES.has(kind);
  return kind !== "favorite" && kind !== "invite" && !LIKES.has(kind);
}

/** «Agregar» back: I give a favorite to who gave me one. */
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
      className={done ? "ml-btn ml-btn--sm ml-btn--secondary" : "ml-btn ml-btn--sm ml-btn--primary"}>
      {done ? "Agregado" : "Agregar"}
    </button>
  );
}

const kindIcon = (k: string) => (k === "like" || k === "favorite" || k === "rlike" ? <HeartIcon size={11} filled /> : k === "invite" ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.invite} /></svg> : k === "mention" ? <b style={{ fontSize: 11, lineHeight: 1 }}>@</b> : k === "reply" ? <ReplyArrow size={11} /> : k === "repost" ? <RepostIcon size={11} /> : <CommentIcon size={11} />);
const hot = (k: string) => k === "like" || k === "favorite" || k === "rlike" || k === "repost";

export function SocialNotices({ unread, newTab, onResources, screen, demo, demoPost }: {
  /** How many were new when Avisos opened (those rows stand out until «Marcar como vistos»). */
  unread: number;
  /** Links open in a new tab (the editor). */
  newTab?: boolean;
  /** An aviso about a fragment: open your wall's Fragmentos. */
  onResources: () => void;
  /** Phone: a full screen under Social's bar ({ top, bottom }); computer: fills Social's window. */
  screen?: { top: string; bottom: number };
  /** /dev/os only: fixed rows instead of the query. */
  demo?: ActivityItem[];
  demoPost?: NoticeDemo;
}) {
  const live = useActivity(!demo);
  const a = demo ? { items: demo, loaded: true } : live;
  const [fresh] = useState(unread);
  const [post, setPost] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [filter, setFilter] = useState<NoticeFilter>("todo");
  const blocked = useBlocks();
  const items = useMemo(() => a.items.map((it, i) => ({ it, isNew: !cleared && i < fresh })).filter(x => !blocked.has(x.it.actor.id) && noticeMatches(x.it.kind, filter)), [a.items, filter, fresh, cleared, blocked]);
  return (
    <div className={`ml-avisos${screen ? " ml-avisos--screen" : ""}`} style={screen ? { top: screen.top, bottom: screen.bottom } : undefined}>
      <div className="ml-avisos__head">
        <h2>Avisos</h2>
        <button type="button" className="ml-btn ml-btn--sm ml-btn--secondary" disabled={cleared || !fresh}
          onClick={() => { setCleared(true); markActivitySeen(); }}>Marcar como vistos</button>
      </div>
      <SideScroll active={filter} className="ml-avisos__chips" role="tablist" aria-label="Filtrar avisos">
        {NOTICE_FILTERS.map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{l}</button>
        ))}
      </SideScroll>
      <div className="ml-avisos__list">
        {!a.loaded && <p className="ml-avisos__empty">Cargando…</p>}
        {a.loaded && items.length === 0 && <div className="ml-avisos__empty"><BellIcon size={30} /></div>}
        {items.map(({ it, isNew }, i) => (
          <a key={`${it.postId}-${it.kind}-${i}`} className={`ml-aviso${isNew ? " ml-aviso--new" : ""}`}
            href={it.kind === "favorite" || it.kind === "invite" ? (it.actor.handle ? `/${it.actor.handle}` : undefined) : it.src ? (it.wallHandle ? `/${it.wallHandle}?muro=recursos` : undefined) : it.wallHandle ? `/${it.wallHandle}?muro=1` : undefined}
            target={newTab && !it.src ? "_blank" : undefined} rel="noreferrer"
            onClick={it.src ? e => { e.preventDefault(); onResources(); }
              // Here, with its conversation; with ⌘ / the middle button, its wall in another tab.
              : it.postId && it.kind !== "favorite" && it.kind !== "invite" ? e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setPost(it.postId); } : undefined}
            aria-label={`${it.actor.handle ? "@" + it.actor.handle : "alguien"} · ${it.body}`}>
            <span className="ml-aviso__av">
              <Avatar a={it.actor} size={40} />
              <span aria-hidden className={`ml-aviso__kind${hot(it.kind) ? " ml-aviso__kind--hot" : ""}`}>{kindIcon(it.kind)}</span>
            </span>
            <span className="ml-aviso__txt">
              <b>@{it.actor.handle || "?"}</b>{" "}
              {it.kind === "mention" && <><span>te mencionó</span>{": "}</>}
              <span data-no-i18n={it.kind === "favorite" || it.kind === "invite" || it.kind === "rlike" || (it.kind === "repost" && it.src) ? undefined : ""}>{it.kind === "repost" && !it.src ? `reposteó: ${it.body}` : it.body}</span>
            </span>
            {it.src && <img src={thumbOf(it.src, 96)} alt="" width={36} height={36} draggable={false} className="ml-aviso__pic" />}
            {it.kind === "favorite" ? <FavBack userId={it.actor.id} mutual={it.mutual} /> : <span className="ml-aviso__at">{timeAgo(it.at)}</span>}
          </a>
        ))}
      </div>
      {post && <NoticePost id={post} newTab={newTab} demo={demoPost} onClose={() => setPost(null)} />}
    </div>
  );
}
