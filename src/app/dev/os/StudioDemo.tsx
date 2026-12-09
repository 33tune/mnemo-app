"use client";
/**
 * /dev/os — Etapa 3a: el Estudio del celular (barra, Dock, ventanas reales con PhoneStudio / Ajustes finos,
 * Mi card, pastilla y «¿Cuál de estos?») sobre una card de prueba, para verlo sin iniciar sesión. La card no se
 * dibuja: solo un recuadro donde iría. Los cambios viven en memoria.
 */
import React, { useMemo, useState } from "react";
import type { ProfileCardData, PublishState } from "@/types";
import { MlButton } from "@/ui/os";
import ProfileInspector from "@/components/canvas/ProfileInspector";
import { createSelectionMemory } from "@/lib/editorSelection";
import { cardBaseColor } from "@/lib/cardColors";
import type { ObjectId } from "@/lib/inspectorObjects";
import { StudioTopBar } from "@/components/os/studio/StudioTopBar";
import { StudioDock } from "@/components/os/studio/StudioDock";
import { StudioPill } from "@/components/os/studio/StudioPill";
import { StudioWhich, type WhichItem } from "@/components/os/studio/StudioWhich";
import { ShellToasts, shellToast } from "@/components/os/ShellToast";
import {
  STUDIO_DOCK_H, studioApps, studioPill, studioPlaceOf, studioTab, studioWinHeight, type StudioScope, type StudioWin,
} from "@/components/os/studio/studioLogic";

const START: ProfileCardData = {
  id: "demo-card", x: 0, y: 0, w: 300, h: 430, zIndex: 1, layer: 2, depth: 0.5, rotation: 0,
  pfpAnchorX: 0.5, pfpAnchorY: 0.5, photo: "/logo.webp", name: "LuxetVeritas", status: "hola", handle: "nico",
  photoX: 50, photoY: 34, textX: 50, textY: 72, photoSize: "md", bgColor: "", bgImage: "", borderRadius: 20, opacity: 1,
  stickers: [
    { id: "s1", src: "/logo.webp", x: 0.2, y: 0.6, w: 0.25, aspect: 1, front: true } as NonNullable<ProfileCardData["stickers"]>[number],
    { id: "s2", src: "/logo.webp", x: 0.3, y: 0.65, w: 0.25, aspect: 1, front: false, hidden: true } as NonNullable<ProfileCardData["stickers"]>[number],
  ],
} as ProfileCardData;

export function StudioDemo() {
  const [on, setOn] = useState(false);
  return (
    <>
      <MlButton variant="secondary" onClick={() => setOn(true)}>Ver el Estudio del celular</MlButton>
      {on && <Studio onExit={() => setOn(false)} />}
    </>
  );
}

function Studio({ onExit }: { onExit: () => void }) {
  const [card, setCard] = useState(START);
  const [hist, setHist] = useState<ProfileCardData[]>([]);
  const [object, setObject] = useState<ObjectId>("photo");
  const [scope, setScope] = useState<StudioScope>("card");
  const [win, setWin] = useState<StudioWin | null>(null);
  const [full, setFull] = useState(false);
  const [sel, setSel] = useState<ObjectId | null>(null);
  const [which, setWhich] = useState<WhichItem[] | null>(null);
  const [pub, setPub] = useState<PublishState>("idle");
  const memory = useMemo(() => createSelectionMemory(), []);
  const vh = typeof window !== "undefined" ? window.innerHeight : 844;
  const winH = studioWinHeight(!!win?.tall, vh);
  const change = (p: Partial<ProfileCardData>) => { setHist(h => [...h, card]); setCard(c => ({ ...c, ...p })); setPub("pending"); };
  const undo = () => setHist(h => { if (!h.length) return h; setCard(h[h.length - 1]); return h.slice(0, -1); });
  const openWin = (w: StudioWin | null) => {
    setWin(w); setSel(null); setFull(false);
    const o = w && (w.object ?? studioTab(w, x => x)?.object);
    if (o) setObject(o);
  };
  const openPart = (id: ObjectId) => { const p = studioPlaceOf(id); setScope(p.scope); openWin(p.win); };
  const bottom = full ? Math.round(vh * 0.52) : win ? winH : STUDIO_DOCK_H;
  const parts: ObjectId[] = ["photo", "name", "handle", "links"];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 700, background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}>
      <StudioTopBar scope={scope} onScope={s => { setScope(s); setWin(null); setSel(null); setFull(false); }}
        canUndo={hist.length > 0} canRedo={false} onUndo={undo} onRedo={() => {}}
        publishState={pub} onPublish={() => { setPub("publishing"); window.setTimeout(() => setPub("success"), 600); }}
        onPreview={() => shellToast("(prueba) Vista previa")} onBack={onExit} />
      {/* Donde iría la card: cada fila es una parte que se toca (1 = pastilla, 2 = su ventana); mantener = ¿Cuál? */}
      <div style={{ position: "absolute", left: "50%", top: 70, transform: "translateX(-50%)", width: 220, height: `calc(100% - ${bottom + 90}px)`,
        borderRadius: 20, background: "rgba(255,255,255,.08)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.2)", display: "flex", flexDirection: "column", gap: 8, padding: 14, boxSizing: "border-box" }}
        data-profile-card="">
        {parts.map(p => (
          <button key={p} type="button" data-role={p} className="demo-part"
            style={{ height: 34, borderRadius: 8, border: "none", background: "rgba(255,255,255,.14)", color: "#fff" }}
            onContextMenu={e => { e.preventDefault(); setWhich([
              { key: "sticker:s1", label: "Sticker 2", sub: "Delante", thumb: "/logo.webp" },
              { key: `part:${p}`, label: p, sub: "Parte de la card" },
              { key: "sticker:s2", label: "Sticker 1", sub: "Oculto · Detrás", thumb: "/logo.webp" },
            ]); }}
            onClick={() => { if (win || sel === p) openPart(p); else { setSel(p); setObject(p); } }}>{p}</button>
        ))}
      </div>
      {!win && !full && <StudioDock apps={studioApps(scope, true)} open={null} onApp={a => {
        if (a.sala) { shellToast(`(prueba) ${a.title}`); return; }
        openWin({ app: a.id, tab: a.tabs[0]?.id ?? a.id });
      }} />}
      {sel && !win && (() => {
        const el = document.querySelector<HTMLElement>(`[data-role="${sel}"]`);
        const r = el?.getBoundingClientRect();
        return r ? <StudioPill rect={{ left: r.left, top: r.top, width: r.width, height: r.height }} label={sel} actions={studioPill(sel)}
          top={56} bottom={vh - bottom} onAction={a => openWin(a.win)} onMore={() => openPart(sel)} /> : null;
      })()}
      {(win || full) && (
        <ProfileInspector card={card} baseColor={cardBaseColor(card)} object={object} onSelectObject={setObject} memory={memory}
          onChange={change} onClose={() => setFull(false)} returnFocusTo={() => null} top={56} width={typeof window !== "undefined" ? window.innerWidth : 390}
          mode="sheet" height={bottom} collapsed={!full} onExpand={() => setFull(true)}
          studio={{ onPickPhoto: () => shellToast("(prueba) Elegir foto"), win, winHeight: winH, onWin: openWin, onOpenPart: openPart,
            onSticker: () => openWin({ app: "stickers", tab: "stickers" }), onUndo: undo }} />
      )}
      {which && <StudioWhich items={which} onClose={() => setWhich(null)} onPick={it => { setWhich(null); shellToast(`(prueba) ${it.label}`); }} />}
      <ShellToasts />
    </div>
  );
}
