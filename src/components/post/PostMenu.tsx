"use client";
/**
 * Los tres puntitos de un post (2026-12-28): a list with words, on top of everything (a piece of the grid cuts what comes out of it).
 * Guardar una foto lives here: what is kept goes to «Guardados» (savedPics.ts), only a reference: nothing is uploaded again.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { shellToast } from "@/components/os/ShellToast";
import { requestVerify, useVerified } from "@/lib/verify";
import { isSaved, openSaved, toggleSaved, useSaved } from "@/lib/savedPics";
import type { WallPost } from "@/lib/wall";

const SaveIcon = ({ on }: { on?: boolean }) => (
  <svg width={17} height={17} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M6 3.500h12V21l-6-4.800L6 21z" /></svg>
);

/** A picture of somebody else's can be kept. */
export const canSavePic = (post: WallPost, viewer?: string | null): boolean =>
  !!viewer && post.attach?.kind === "image" && !post.attach.gone && post.author.id !== viewer && post.attach.ownerId !== viewer;

export interface PostMenuItem { label: string; icon: React.ReactNode; run: () => void; red?: boolean }

export function PostMenu({ at, post, viewer, items, onClose }: { at: HTMLElement; post: WallPost; viewer?: string | null; items: PostMenuItem[]; onClose: () => void }) {
  const save = canSavePic(post, viewer);
  const list = useSaved(viewer, save), saved = save && isSaved(list, post.attach!);
  const ver = useVerified();
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>();
  const close = useRef(onClose); close.current = onClose;
  useLayoutEffect(() => {
    const r = at.getBoundingClientRect(), m = box.current!.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const above = r.top - m.height - 6;
    setPos({ left: Math.max(8, Math.min(vw - m.width - 8, r.right - m.width)), top: above >= 8 ? above : Math.min(r.bottom + 6, window.innerHeight - m.height - 8) });
  }, [at]);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    const off = () => close.current();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); at.focus({ preventScroll: true }); off(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault(); e.stopImmediatePropagation();
      const all = [...(box.current?.querySelectorAll<HTMLElement>("button") ?? [])], i = all.indexOf(document.activeElement as HTMLElement);
      all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    };
    window.addEventListener("keydown", key, true); window.addEventListener("resize", off);
    return () => { window.removeEventListener("keydown", key, true); window.removeEventListener("resize", off); };
  }, [at]);
  const keep = async () => {
    if (ver.verified === false) { requestVerify(); return; }
    const a = post.attach!;
    // Whoever published it is who it is from, unless it already was somebody else's.
    const now = await toggleSaved(viewer!, { ...a, ownerHandle: a.ownerHandle ?? (a.ownerId === post.author.id ? post.author.handle ?? undefined : undefined) });
    if (now === null) shellToast("No se pudo guardar. Prueba de nuevo.");
    else if (now) shellToast("Está en Guardados", { label: "Ver", run: openSaved });
    else shellToast("Ya no está en Guardados");
  };
  const all: PostMenuItem[] = save ? [{ label: saved ? "Quitar de Guardados" : "Guardar imagen", icon: <SaveIcon on={saved} />, run: () => void keep() }, ...items] : items;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div className="ml pst-menu" data-mnemo-ui="" data-export-skip="" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} onWheel={onClose}
      onPointerDown={stop} onPointerUp={stop} onMouseDown={stop} onTouchStart={stop} onTouchMove={e => { e.stopPropagation(); onClose(); }} onKeyDown={stop}>
      <div ref={box} role="menu" aria-label="Más" className="pst-menu__box" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? undefined : "hidden" }}>
        {all.map(x => <button key={x.label} type="button" role="menuitem" data-red={x.red || undefined} onClick={() => { onClose(); x.run(); }}>{x.icon}<span>{x.label}</span></button>)}
      </div>
    </div>, document.body);
}
