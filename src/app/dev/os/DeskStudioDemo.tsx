"use client";
/**
 * /dev/os — Etapa 3b: el editor de la compu (barra de menú del editor, Mi card fija, inspector real con pestañas
 * de carpeta, Dock y clic derecho) sobre una card de prueba, para verlo sin iniciar sesión. La card no se dibuja:
 * solo un recuadro con sus partes. Los cambios viven en memoria.
 */
import React, { useMemo, useState } from "react";
import type { ProfileCardData, PublishState } from "@/types";
import { MlButton } from "@/ui/os";
import ProfileInspector from "@/components/canvas/ProfileInspector";
import { createSelectionMemory } from "@/lib/editorSelection";
import { cardBaseColor } from "@/lib/cardColors";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { chipLabel, inspectorObject, type ObjectId } from "@/lib/inspectorObjects";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { DeskEditorTools, DeskScopeSwitch } from "@/components/os/studio/DeskEditorTools";
import { DeskFiles } from "@/components/os/studio/DeskFiles";
import { DeskStudioDock } from "@/components/os/studio/DeskStudioDock";
import { DeskContextMenu } from "@/components/os/studio/DeskContextMenu";
import { hidePartPatch } from "@/components/os/studio/StudioFiles";
import { ShellToasts, shellToast } from "@/components/os/ShellToast";
import { deskAppObject, deskDockApps, deskDockKey, deskFilesSpace, deskPartMenu, type DeskMenuEntry, type DeskMenuAction } from "@/components/os/studio/deskStudio";
import { studioPlaceOf, type StudioScope } from "@/components/os/studio/studioLogic";

const START: ProfileCardData = {
  id: "demo-card", x: 0, y: 0, w: 300, h: 430, zIndex: 1, layer: 2, depth: 0.5, rotation: 0,
  pfpAnchorX: 0.5, pfpAnchorY: 0.5, photo: "/logo.webp", name: "LuxetVeritas", status: "hola", handle: "nico",
  photoX: 50, photoY: 34, textX: 50, textY: 72, photoSize: "md", bgColor: "", bgImage: "", borderRadius: 20, opacity: 1,
  stickers: [{ id: "s1", src: "/logo.webp", x: 0.2, y: 0.6, w: 0.25, aspect: 1, front: true } as NonNullable<ProfileCardData["stickers"]>[number]],
} as ProfileCardData;

export function DeskStudioDemo() {
  const [on, setOn] = useState(false);
  return (
    <>
      <MlButton variant="secondary" onClick={() => setOn(true)}>Ver el editor de la compu</MlButton>
      {on && <Desk onExit={() => setOn(false)} />}
    </>
  );
}

function Desk({ onExit }: { onExit: () => void }) {
  const [card, setCard] = useState(START);
  const [object, setObject] = useState<ObjectId | null>("name");
  const [scope, setScope] = useState<StudioScope>("card");
  const [pub, setPub] = useState<PublishState>("pending");
  const [addOpen, setAddOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [ctx, setCtx] = useState<{ x: number; y: number; title: string; items: DeskMenuEntry[]; run: (a: DeskMenuAction) => void } | null>(null);
  const memory = useMemo(() => createSelectionMemory(), []);
  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const pinned = deskFilesSpace(vw) > 0;
  const left = deskFilesSpace(vw);
  const inspW = 344;
  const change = (p: Partial<ProfileCardData>) => { setCard(c => ({ ...c, ...p })); setPub("pending"); };
  const open = (id: ObjectId) => { setScope(studioPlaceOf(id).scope); setObject(id); };
  const menus: MenuDef[] = [
    { label: "myLand", logo: true, items: [{ label: "Volver a Inicio", keys: "⌘E", run: onExit }] },
    { label: "Archivo", items: [{ label: "Publicar", run: () => setPub("success"), disabled: pub !== "pending" }] },
    { label: "Editar", items: [{ label: "Deshacer", keys: "⌘Z", run: () => {} }, "sep", { label: "Duplicar", keys: "⌘D", run: () => {}, disabled: true }] },
    { label: "Ver", items: (["card", "muro", "sala"] as const).map(s => ({ label: s === "card" ? "Card" : s === "muro" ? "Muro" : "Sala", checked: scope === s, run: () => setScope(s) })) },
    { label: "Agregar", items: [{ label: "Texto", run: () => shellToast("(prueba) Texto") }, { label: "Imagen", run: () => shellToast("(prueba) Imagen") }] },
    { label: "Ventana", items: [{ label: "Feed", run: () => {} }] },
    { label: "Ayuda", items: [{ label: "Guía", run: () => {} }] },
  ];
  const apps = deskDockApps(scope, true);
  // Como CanvasBoard: el editor de la compu marca <html data-desk-studio> (estilos del inspector como ventana).
  React.useEffect(() => { document.documentElement.setAttribute("data-desk-studio", ""); return () => document.documentElement.removeAttribute("data-desk-studio"); }, []);
  const parts: ObjectId[] = scope === "muro" ? ["wallMain", "wallText"] : ["photo", "name", "handle", "views", "links"];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 700, background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}>
      <MenuBar menus={menus} label="Barra de menú del editor"
        right={<DeskEditorTools scope={scope} onScope={s => { setScope(s); setObject(s === "muro" ? "wallMain" : s === "sala" ? null : "photo"); }}
          canUndo canRedo={false} onUndo={() => {}} onRedo={() => {}} undoKeys="⌘Z" redoKeys="⇧⌘Z"
          publishState={pub} onPublish={() => { setPub("publishing"); window.setTimeout(() => setPub("success"), 600); }} previewHref="/nico" onShare={() => {}} hideScope />} />
      <DeskScopeSwitch scope={scope} onScope={s => { setScope(s); setObject(s === "muro" ? "wallMain" : s === "sala" ? null : "photo"); }} left={left + (vw - left - (object ? inspW + 16 : 0)) / 2} top={MENU_BAR_H + 12} />
      {(pinned || filesOpen) && (
        <DeskFiles scope={scope} card={card} ctx={{ card, effective: getProfileCardEffects(card), baseColor: cardBaseColor(card), viewCount: 12 }}
          active={object} onOpen={open} onSticker={() => open("stickers")} onChange={change}
          room={{ rows: [{ id: "t1", name: "Texto", detail: "hola mundo", layer: 2, locked: false }, { id: "i1", name: "Imagen", thumb: "/logo.webp", layer: 0, locked: true }],
            selected: new Set(), onSelect: () => {}, onToggleLock: () => {}, onLayers: () => shellToast("(prueba) Capas"), onSettings: () => shellToast("(prueba) Ajustes de la sala") }}
          top={MENU_BAR_H + 10} bottom={pinned ? 12 : 98} floating={!pinned} onClose={() => setFilesOpen(false)} />
      )}
      <div data-profile-card="" style={{ position: "absolute", left: left + (vw - left - inspW - 16) / 2, top: 110, transform: "translateX(-50%)", width: 260, height: 380,
        borderRadius: 20, background: "rgba(255,255,255,.08)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.2)", display: "flex", flexDirection: "column", gap: 8, padding: 14, boxSizing: "border-box" }}>
        {parts.map(p => (
          <div key={p} data-role={p} role="button" tabIndex={0} style={{ height: 40, borderRadius: 8, background: "rgba(255,255,255,.14)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}
            onClick={() => open(p)}
            onContextMenu={e => {
              e.preventDefault();
              const hide = hidePartPatch(p, card);
              setCtx({ x: e.clientX, y: e.clientY, title: chipLabel(inspectorObject(p)), items: deskPartMenu(p, hide?.hidden), run: a => {
                if ((a === "hide" || a === "show") && hide) change(hide.patch); else if (a === "cardBg" || a === "cardFx") open(a); else open(p);
              } });
            }}>{chipLabel(inspectorObject(p))}</div>
        ))}
      </div>
      {object && scope !== "sala" && (
        <ProfileInspector card={card} baseColor={cardBaseColor(card)} object={object} onSelectObject={setObject} memory={memory} viewCount={12}
          onChange={change} onClose={() => setObject(null)} returnFocusTo={() => null} top={MENU_BAR_H + 10} width={inspW} mode="dock"
          collapsed={false} onExpand={() => {}} desk />
      )}
      <DeskStudioDock apps={apps} open={Object.fromEntries(apps.map(a => [a.id, a.id === "files" ? pinned || filesOpen : !!object && a.tabs.some(t => t.object === object)]))}
        onApp={a => { if (a.id === "files") { if (!pinned) setFilesOpen(o => !o); return; } const o = deskAppObject(a); if (o) open(o); else shellToast(`(prueba) ${a.title}`); }}
        keyOf={id => deskDockKey(scope, true, id)} addOpen={addOpen} onAdd={() => setAddOpen(o => !o)} left={left + (vw - left - (object ? inspW + 16 : 0)) / 2} onHome={onExit} homeKeys="⌘E" />
      {ctx && <DeskContextMenu x={ctx.x} y={ctx.y} title={ctx.title} items={ctx.items} onPick={ctx.run} onClose={() => setCtx(null)} />}
      <ShellToasts />
    </div>
  );
}
