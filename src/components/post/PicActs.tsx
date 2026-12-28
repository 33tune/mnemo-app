"use client";
/**
 * Guardar y repostear una foto con un toque (2026-12-28). On a computer the two buttons come over the picture with the mouse on the piece;
 * on a phone they are under the open post. What is kept goes to «Guardados» (savedPics.ts), only a reference: nothing is uploaded again.
 */
import React, { useEffect, useRef, useState } from "react";
import { RepostGlyph } from "@/components/wall/WallParts";
import { shellToast } from "@/components/os/ShellToast";
import { requestVerify, useVerified } from "@/lib/verify";
import { isSaved, openSaved, toggleSaved, useSaved } from "@/lib/savedPics";
import type { WallPost } from "@/lib/wall";

export const SaveIcon = ({ on, size = 15 }: { on?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" aria-hidden><path d="M6 3.500h12V21l-6-4.800L6 21z" /></svg>
);

export function PicActs({ post, viewer, onRepost, open, width }: { post: WallPost; viewer?: string | null; onRepost?: () => void; /** Under an open post: always there. */ open?: boolean; width?: number }) {
  const a = post.attach;
  const [near, setNear] = useState(false);
  const list = useSaved(viewer, near || !!open);
  const [busy, setBusy] = useState(false);
  const ver = useVerified();
  const root = useRef<HTMLDivElement>(null), shown = !!viewer && !!a && post.author.id !== viewer;
  // What I keep is read when the mouse gets to a picture, not for every one that goes by.
  useEffect(() => {
    const t = open ? null : root.current?.closest(".pst"), on = () => setNear(true);
    t?.addEventListener("pointerenter", on, { once: true });
    return () => t?.removeEventListener("pointerenter", on);
  }, [open, shown]);
  if (!viewer || !a || a.gone || a.kind !== "image" || post.author.id === viewer) return null;
  const saved = isSaved(list, a), mine = a.ownerId === viewer;
  const save = async () => {
    if (busy) return;
    if (ver.verified === false) { requestVerify(); return; }
    setBusy(true);
    // Whoever published it is who it is from, unless it already was somebody else's.
    const now = await toggleSaved(viewer, { ...a, ownerHandle: a.ownerHandle ?? (a.ownerId === post.author.id ? post.author.handle ?? undefined : undefined) });
    setBusy(false);
    if (now === null) shellToast("No se pudo guardar. Prueba de nuevo.");
    else if (now) shellToast("Está en Guardados", { label: "Ver", run: openSaved });
    else shellToast("Ya no está en Guardados");
  };
  const again = onRepost && post.wallOwner !== viewer;
  if (mine && !again) return null;
  // A small picture: only the icons, or they cover the middle of it, where one clicks to open it.
  const bare = !open && !!width && width < 250;
  const n = open && (post.reposts ?? 0) > 0 ? ` · ${post.reposts}` : "";
  return (
    <div className={open ? "pst-do" : "pst-acts"} data-bare={bare || undefined} ref={root}>
      {!mine && <button type="button" aria-pressed={saved} aria-label={saved ? "Guardada" : "Guardar"} title={bare ? (saved ? "Guardada" : "Guardar") : undefined} disabled={busy} onClick={() => void save()}><SaveIcon on={saved} />{!bare && (saved ? "Guardada" : "Guardar")}</button>}
      {again && <button type="button" aria-pressed={!!post.reposted} aria-label={post.reposted ? "Reposteado" : "Repostear"} title={bare ? (post.reposted ? "Reposteado" : "Repostear") : undefined} onClick={() => { onRepost(); if (!post.reposted) shellToast("Reposteado en tu muro"); }}><RepostGlyph size={15} />{!bare && (post.reposted ? "Reposteado" : "Repostear")}{n && <span data-no-i18n="">{n}</span>}</button>}
    </div>
  );
}
