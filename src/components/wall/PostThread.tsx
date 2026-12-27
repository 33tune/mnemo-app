"use client";
/**
 * Comentar ahí mismo (2026-11-28, pedido del usuario: "en el celular, si quiero
 * comentar un repost o un post de mi feed, me manda al link de la persona").
 * A post shown OUTSIDE its own wall (the Feed, a repost on someone's wall) opens
 * its replies right under it, with a composer that answers on the post's real
 * wall (post_wall with p_parent).
 */
import { apiJson } from "@/lib/api/direct";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocks } from "@/lib/blocks";
import { hexAlpha } from "@/lib/comments";
import type { PostStyle, WallPost } from "@/lib/wall";
import { deletePost, reportPost, sendPost, togglePostLike } from "@/hooks/useWall";
import { track } from "@/lib/track";
import { PostView, Composer } from "./WallParts";
import { SkelPosts } from "@/components/ui/Skeleton";

export async function replyToPost(post: Pick<WallPost, "id" | "wallOwner">, body: string, style: PostStyle): Promise<string | null> {
  const e = await sendPost({ owner: post.wallOwner, body, style, parent: post.id });
  if (!e) track("feed_reply");
  return e;
}

/** The wall's own replies (its state already counts, likes and moderates them). */
export interface ThreadCtl {
  list: WallPost[] | null;
  owner: boolean;
  canWrite: boolean;
  like: (id: string) => void;
  remove: (id: string) => void;
  report: (id: string) => void;
  send: (body: string, style: PostStyle) => Promise<string | null>;
}

export function PostThread({ post, viewer, ink, accent, wallBg, newTab, onReplied, onRemoved, lima, flat, ctl, loginHref, focus }: {
  post: WallPost; viewer: string | null | undefined; ink: string; accent: string; wallBg: string; newTab?: boolean;
  /** Grafito panels (Feed): lime send button. */
  lima?: boolean;
  /** An open post (2026-12-26): the whole width, with its title and the box to answer always at hand. */
  flat?: boolean;
  /** On its own wall. Without it the replies are read and written here. */
  ctl?: ThreadCtl;
  loginHref?: string;
  /** The answer an aviso talks about: marked, in view, and answered by default. */
  focus?: string;
  onReplied?: () => void;
  onRemoved?: () => void;
}) {
  const [own, setOwn] = useState<WallPost[] | null>(null);
  // Responder a una respuesta (2026-11-29, pedido del usuario: "que se pueda responder a los comentarios, para que la
  // gente discuta"): same thread (one level), the text starts with @who.
  const [to, setTo] = useState<WallPost["author"] | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const local = !ctl;
  const load = useCallback(() => {
    if (!local) return;
    apiJson<{ posts?: WallPost[] }>(`/api/wall?parent=${post.id}`)
      .then(d => setOwn(d?.posts ?? []), () => setOwn([]));
  }, [post.id, local]);
  useEffect(() => { load(); }, [load]);
  const blocked = useBlocks(), all = ctl ? ctl.list : own;
  const list = useMemo(() => (blocked.size ? all?.filter(r => !blocked.has(r.author.id)) ?? null : all), [all, blocked]);
  const like = ctl?.like ?? ((id: string) => {
    const flip = (p: WallPost) => (p.id === id ? { ...p, liked: !p.liked, likes: Math.max(0, p.likes + (p.liked ? -1 : 1)) } : p);
    setOwn(l => l?.map(flip) ?? l);
    togglePostLike(id).then(r => { if (!r) setOwn(l => l?.map(flip) ?? l); });
  });
  const remove = ctl?.remove ?? ((id: string) => {
    const before = own;
    setOwn(l => l?.filter(p => p.id !== id) ?? l);
    deletePost(id).then(ok => { if (ok) onRemoved?.(); else setOwn(before); });
  });
  const report = ctl?.report ?? ((id: string) => { reportPost(id).then(() => undefined); });
  const at = useRef<HTMLDivElement>(null);
  const found = !!focus && !!list?.some(r => r.id === focus);
  useEffect(() => {
    if (!found) return;
    const r = list!.find(x => x.id === focus)!;
    if (r.author.id !== viewer) setTo(r.author);
    const t = window.setTimeout(() => at.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" }), 120);
    return () => window.clearTimeout(t);
  }, [found]); // eslint-disable-line react-hooks/exhaustive-deps
  const canWrite = !!viewer && (ctl ? ctl.canWrite : true);
  const answer = (r: WallPost) => { setTo(r.author); setFocusKey(k => k + 1); };
  const acts = (r: WallPost) => ({
    post: r, accent, wallBg, viewer, newTab, opId: post.author.id, wallOwner: ctl?.owner,
    onLike: () => like(r.id), onDelete: () => remove(r.id), onReport: () => report(r.id),
  });
  // One under the other, in the order they were said (2026-12-27, pedido del usuario: not in a grid).
  const rows = list?.map(r => <div key={r.id} aria-current={r.id === focus || undefined}><PostView {...acts(r)} compact ink={ink} onReply={canWrite ? () => answer(r) : undefined} /></div>);
  const writer = canWrite && (
    <Composer ink={ink} accent={accent} wallBg={wallBg} lima={lima} focusKey={focusKey} placeholder={`Responder a @${(to ?? post.author).handle || "?"}`}
      replyTo={to} onCancelReply={() => setTo(null)}
      onSend={async (body, style) => {
        const text = to?.handle && !body.trimStart().toLowerCase().startsWith(`@${to.handle.toLowerCase()}`) ? `@${to.handle} ${body}` : body;
        const e = await (ctl ? ctl.send(text, style) : replyToPost(post, text, style));
        if (!e) { setTo(null); load(); onReplied?.(); }
        return e;
      }} />
  );
  if (flat) return (
    <div ref={at} className="pstt" style={{ color: ink }}>
      <h3 className="pstt__h">Respuestas{list?.length ? <span style={{ opacity: .6, fontWeight: 600 }}>{list.length}</span> : null}</h3>
      {list === null && <div style={{ padding: "0 12px" }}><SkelPosts n={3} /></div>}
      {list?.length === 0 && <p className="pstt__none">{canWrite ? "Todavía nadie respondió. Empieza la charla." : "Todavía nadie respondió."}</p>}
      {!!rows?.length && <div className="pstt__list">{rows}</div>}
      <div className="pstt__write">
        {writer || (viewer === null && loginHref ? <a href={loginHref} style={{ color: ink, font: "600 14px system-ui, sans-serif" }}>Entra para responder</a> : <span style={{ opacity: .6 }}>{viewer ? "Este muro está cerrado." : ""}</span>)}
      </div>
    </div>
  );
  return (
    <div style={{ marginLeft: 38, paddingLeft: 10, borderLeft: `2px solid ${hexAlpha(ink, 0.14)}` }}>
      {list === null && <div style={{ padding: "6px 0", color: hexAlpha(ink, 0.5), fontSize: 12 }}>…</div>}
      {rows}
      {writer && <div style={{ padding: "6px 0 4px" }}>{writer}</div>}
    </div>
  );
}
