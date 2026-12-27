"use client";
/**
 * Un aviso abre su post ahí mismo (2026-12-26): over Avisos, the post with its conversation, the answer it talks about marked
 * and the box ready to answer that person. (Before, it opened that wall in another tab and you had to look for it.)
 */
import React, { useEffect, useRef, useState } from "react";
import { useBlocks } from "@/lib/blocks";
import { apiJson } from "@/lib/api/direct";
import type { WallPost } from "@/lib/wall";
import { deletePost, reportPost, togglePostLike } from "@/hooks/useWall";
import { useViewerId } from "@/lib/viewer";
import { PostThread, type ThreadCtl } from "@/components/wall/PostThread";
import { ResourceViewer, type ResourceTarget } from "@/components/wall/Resources";
import { PostOpen } from "./PostOpen";
import { PostTile } from "./PostTile";

/** /dev only: a fixed post instead of the query. */
export type NoticeDemo = (id: string) => { post: WallPost; focus?: string; ctl: ThreadCtl };
const INK = "#f5f5f7", BG = "#000000", ACC = "#f5f5f7";

export function NoticePost({ id, onClose, newTab, demo }: { id: string; onClose: () => void; newTab?: boolean; demo?: NoticeDemo }) {
  const me = useViewerId();
  const [d, setD] = useState<{ post: WallPost | null; focus?: string } | null>(null);
  const [pic, setPic] = useState<ResourceTarget | null>(null);
  const fixed = demo?.(id);
  useEffect(() => {
    if (demo) { const x = demo(id); setD({ post: x.post, focus: x.focus }); return; }
    let on = true;
    apiJson<{ posts?: WallPost[]; focus?: string | null }>(`/api/wall?post=${id}`)
      .then(r => { if (on) setD({ post: r?.posts?.[0] ?? null, focus: r?.focus ?? undefined }); }, () => { if (on) setD({ post: null }); });
    return () => { on = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = d?.post;
  // Blocked from here: there is nothing left to show.
  const gone = useBlocks().has(post?.author.id ?? ""), leave = useRef(onClose); leave.current = onClose;
  useEffect(() => { if (gone) leave.current(); }, [gone]);
  const viewer = demo ? "u-yo" : me;
  const patch = (f: (p: WallPost) => WallPost) => setD(x => (x?.post ? { ...x, post: f(x.post) } : x));
  const flip = () => patch(p => ({ ...p, liked: !p.liked, likes: Math.max(0, p.likes + (p.liked ? -1 : 1)) }));
  const acts = post && {
    post, accent: ACC, wallBg: BG, ink: INK, viewer, newTab, wallOwner: !!viewer && post.wallOwner === viewer,
    onLike: () => { flip(); if (!demo) togglePostLike(post.id).then(r => { if (!r) flip(); }); },
    onDelete: () => { if (demo) { onClose(); return; } deletePost(post.id).then(ok => { if (ok) onClose(); }); },
    onReport: () => { if (!demo) reportPost(post.id).then(() => undefined); },
    onOpenAttach: (a: NonNullable<WallPost["attach"]>) => setPic({ ownerId: a.ownerId, ownerHandle: a.ownerHandle ?? "", key: a.key, src: a.src }),
  };
  return (
    <div className="pstf-black" style={{ display: "contents" }}>
      <PostOpen label="Volver a Avisos" blocked={!!pic} onClose={onClose} piece={acts ? width => <PostTile {...acts} width={width} whole /> : undefined}>
        {!d && <p className="pstt__none">Cargando…</p>}
        {d && !post && <p className="pstt__none">Este post ya no está.</p>}
        {post && (
          <PostThread key={post.id} flat lima post={post} viewer={viewer} ink={INK} accent={ACC} wallBg={BG} newTab={newTab} focus={d?.focus} ctl={fixed?.ctl}
            onReplied={() => patch(p => ({ ...p, replies: p.replies + 1 }))} onRemoved={() => patch(p => ({ ...p, replies: Math.max(0, p.replies - 1) }))} />
        )}
      </PostOpen>
      {pic && <ResourceViewer target={pic} accent={ACC} newTab={newTab} onClose={() => setPic(null)} />}
    </div>
  );
}
