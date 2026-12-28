"use client";
/** «Ver» (2026-12-28): MyBoard over whatever is open, on «Guardados». Mounted once, next to the toasts. */
import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import "@/styles/pocket-os.css";
import { useEscLayer } from "@/ui/os/osLayers";
import { useViewerId } from "@/lib/viewer";
import { onOpenSaved } from "@/lib/savedPics";
import { SAVED_ID } from "@/lib/myBoard";

const MyBoardApp = dynamic(() => import("@/components/pocket/MyBoard"), { ssr: false });

export function SavedHost({ viewer }: { /** The bench. */ viewer?: string }) {
  const real = useViewerId(), me = viewer ?? real;
  const [on, setOn] = useState(false);
  useEffect(() => onOpenSaved(() => setOn(true)), []);
  const close = useCallback(() => { setOn(false); return true; }, []);
  useEscLayer(on, close);
  if (!on || !me || typeof document === "undefined") return null;
  return createPortal(
    <div className="ml svh" data-mnemo-ui="" data-export-skip="" onPointerDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="svh__win" role="dialog" aria-modal="true" aria-label="MyBoard">
        <button type="button" className="svh__x" onClick={close} aria-label="Cerrar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <MyBoardApp ownerUserId={me} ownerHandle="" own startBoard={SAVED_ID} />
      </div>
    </div>, document.body);
}
