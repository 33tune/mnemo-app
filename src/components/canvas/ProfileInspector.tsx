"use client";
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { clearCardPreview, CardTryOnContext } from "@/lib/cardPreview";
import type { ProfileCardData } from "@/types";
import { InspectorShell, CardPaletteProvider } from "@/ui";
import { cardPalette } from "@/lib/cardPalette";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { inspectorObject, chipLabel, PART_IDS, type ObjectId } from "@/lib/inspectorObjects";
import { settingsOf } from "@/lib/settingsIndex";
import type { SettingsSearchConfig } from "@/ui/SettingsSearch";
import type { SelectionMemory } from "@/lib/editorSelection";
import { INSPECTOR_TITLE_ID } from "@/ui/InspectorShell";
import { ObjectList, partIcon } from "./ObjectList";
import ProfileConfigMenu from "./ProfileConfigMenu";
import PhoneStudio from "./PhoneStudio";
import { StudioWindow } from "@/components/os/studio/StudioWindow";
import { StudioFiles } from "@/components/os/studio/StudioFiles";
import { studioApp, studioTab, studioTabs, type StudioWin } from "@/components/os/studio/studioLogic";
import { deskTabsOf } from "@/components/os/studio/deskStudio";
import SideScroll from "@/components/ui/SideScroll";

interface ProfileInspectorProps {
  /** The aside's id ("Editar"'s aria-controls). */
  id?:        string;
  card:       ProfileCardData;
  baseColor:  string;
  linksFits?: boolean;
  buttonsFits?: boolean;
  viewCount?: number;
  canvas?:    { w: number; h: number; topOffset: number };
  /** Controlled (Editor v3 Phase B): the active object comes from the
   * editor selection (editorSelection.ts), never from local state. */
  object:     ObjectId;
  onSelectObject: (id: ObjectId) => void;
  /** Session memory for the body's scroll per object. */
  memory:     SelectionMemory;
  onChange:   (patch: Partial<ProfileCardData>) => void;
  onClose:    () => void;
  returnFocusTo: () => HTMLElement | null;
  top:        number;
  width:      number;
  mode:       "dock" | "sheet";
  height?:    number;
  collapsed:  boolean;
  onExpand:   () => void;
  /** Editor de celular: folded = the Estudio (PhoneStudio.tsx), not a bar. */
  studio?:    StudioProps;
  /** MyLand OS (Etapa 3b): the computer's editor — the app's folder tabs instead of the part picker. */
  desk?:      boolean;
}

/** MyLand OS (Etapa 3a): the phone's Estudio — the open window (null = only the Dock, drawn by the board). */
export interface StudioProps {
  onPickPhoto: () => void;
  win: StudioWin | null;
  winHeight: number;
  /** Changes the window (tab, Ajustes finos, height) or closes it (null). */
  onWin: (w: StudioWin | null) => void;
  /** Mi card: a row opens its part / a sticker. */
  onOpenPart: (id: ObjectId) => void;
  onSticker: (id: string) => void;
  onUndo: () => void;
}

/** Etapa 3b: the folder tabs of the app the part lives in (Textos: Nombre, @usuario, Frase…). Arrows move. */
function DeskFolderTabs({ object, onSelect, panelId }: { object: ObjectId; onSelect: (id: ObjectId) => void; panelId: string }) {
  const { app, tabs } = deskTabsOf(object);
  if (!app || tabs.length < 2) return null;
  const i = Math.max(0, tabs.findIndex(t => t.object === object));
  const onKey = (e: React.KeyboardEvent) => {
    const n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length
      : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (n < 0) return;
    e.preventDefault(); e.stopPropagation();
    onSelect(tabs[n].object);
    requestAnimationFrame(() => document.getElementById(`ml-dtab-${tabs[n].id}`)?.focus());
  };
  return (
    <SideScroll wrapClass="ml-dtabs-wrap" active={object} className="ml ml-dtabs" role="tablist" aria-label={app.title} onKeyDown={onKey}>
      {tabs.map(t => (
        <button key={t.id} id={`ml-dtab-${t.id}`} type="button" role="tab" aria-selected={t.object === object} aria-controls={panelId}
          tabIndex={t.object === object ? 0 : -1} className="ml-dtabs__tab" onClick={() => onSelect(t.object)}>{t.label}</button>
      ))}
    </SideScroll>
  );
}

// The ProfileCard inspector = InspectorShell (docked aside or bottom sheet,
// header with the object's h2 and, under it, ObjectList — the tablist) + the active object's
// sections (tabpanel, ProfileConfigMenu). Phase B: mounted by EditorHost
// (CanvasBoard level), CONTROLLED by the editor selection; it only restores
// and records the body scroll per object (session memory).
export default function ProfileInspector({
  id, card, baseColor, linksFits, buttonsFits, viewCount, canvas, object, onSelectObject, memory,
  onChange, onClose, returnFocusTo, top, width, mode, height, collapsed, onExpand, studio, desk,
}: ProfileInspectorProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  // A hover preview never outlives the panel or a change of part.
  useEffect(() => clearCardPreview, [object]);
  const panelId = `mnemo-inspector-panel-${card.id}`;
  const obj = inspectorObject(object);
  const effective = getProfileCardEffects(card);

  // Liquid glass L6: "Buscar en la tarjeta…" — every part's settings; a hit
  // on another part switches to it first (the shell then opens the card and
  // flashes the control).
  const selectRef = useRef(onSelectObject);
  selectRef.current = onSelectObject;
  const objectRef = useRef(object);
  objectRef.current = object;
  const search = useMemo<SettingsSearchConfig>(() => ({
    placeholder: "Buscar en la tarjeta…",
    hits: settingsOf(PART_IDS, o => partIcon(o as ObjectId)),
    objectLabel: o => chipLabel(inspectorObject(o as ObjectId)),
    go: h => { if (h.object !== objectRef.current) selectRef.current(h.object as ObjectId); },
  }), []);

  function select(id: ObjectId) {
    if (id === object) return;
    onSelectObject(id);
  }
  // r2: in-section links switch object; the link itself unmounts with the
  // old body, so focus goes to the new object's h2 (never <body>).
  function goTo(id: ObjectId) {
    select(id);
    requestAnimationFrame(() => document.getElementById(INSPECTOR_TITLE_ID)?.focus({ preventScroll: true }));
  }
  // Restore the remembered scroll of the object just shown (and on reopen).
  useLayoutEffect(() => {
    if (collapsed) return;
    const body = bodyRef.current;
    if (body) body.scrollTop = memory.scrollOf(card.id, object);
  }, [object, card.id, collapsed, memory]);

  if (studio && mode === "sheet" && collapsed) {
    const win = studio.win;
    if (!win) return null;
    const caption = (o: ObjectId) => chipLabel(inspectorObject(o));
    const tab = studioTab(win, caption);
    const files = win.app === "files";
    const quick = !files && !!tab?.tool;
    const fine = quick ? !!win.fine : false;
    const fineObject: ObjectId = win.object ?? tab?.object ?? (tab?.tool && tab.tool !== "text" ? "cardFx" : object);
    const title = win.app === "part" ? caption(fineObject) : studioApp(win.app)?.title ?? "";
    return (
      <StudioWindow title={title} icon={win.app === "part" ? "text" : studioApp(win.app)?.icon} tabs={studioTabs(win, caption)} tab={tab?.id ?? win.tab} height={studio.winHeight}
        onTab={id => studio.onWin({ app: win.app, tab: id, tall: win.tall, object: win.app === "part" ? win.object : undefined })}
        tall={!!win.tall} onTall={() => studio.onWin({ ...win, tall: !win.tall, focus: undefined })}
        fine={files ? null : quick ? fine : null} onFine={() => studio.onWin({ ...win, fine: !fine, tall: !fine ? true : win.tall, object: undefined })}
        onAll={files ? undefined : () => { if (fineObject !== object) onSelectObject(fineObject); onExpand(); }}
        onClose={() => studio.onWin(null)}>
        <CardTryOnContext.Provider value={true}>
        <CardPaletteProvider value={cardPalette(card, effective)}>
          {files ? (
            <StudioFiles card={card} ctx={{ card, effective, baseColor, viewCount }} onOpen={studio.onOpenPart} onSticker={studio.onSticker} onChange={onChange} />
          ) : quick && !fine ? (
            <PhoneStudio card={card} effective={effective} baseColor={baseColor} object={tab?.object ?? object} onSelectObject={onSelectObject} onChange={onChange}
              tool={tab!.tool} embedded onUndo={studio.onUndo} focusText={!!win.focus}
              onMore={o => { if (o !== object) onSelectObject(o); studio.onWin({ ...win, fine: true, tall: true, object: o }); }} onPickPhoto={studio.onPickPhoto} />
          ) : (
            <div className="ml-swin__fine" data-object={fineObject}>
              <ProfileConfigMenu object={fineObject} card={card} baseColor={baseColor} linksFits={linksFits}
                buttonsFits={buttonsFits} canvas={canvas} onChange={onChange}
                goTo={o => { onSelectObject(o); studio.onWin({ ...win, fine: true, object: o }); }} />
            </div>
          )}
        </CardPaletteProvider>
        </CardTryOnContext.Provider>
      </StudioWindow>
    );
  }

  return (
    <CardTryOnContext.Provider value={true}>
    <InspectorShell
      id={id}
      // Liquid glass header (DS dock): the part's glyph, its name, the route
      // in mono; the part picker stays fixed under it while the cards scroll.
      title={chipLabel(obj)}
      icon={partIcon(object)}
      path={`tarjeta / ${chipLabel(obj).toLowerCase()}`}
      search={search}
      headerExtra={desk && mode === "dock"
        ? <DeskFolderTabs object={object} onSelect={select} panelId={panelId} />
        : <ObjectList active={object} onSelect={select} panelId={panelId} sheet={mode === "sheet"}
          ctx={{ card, effective, baseColor, viewCount }} />
      }
      onClose={onClose}
      returnFocusTo={returnFocusTo}
      top={top}
      width={width}
      mode={mode}
      height={height}
      collapsed={collapsed}
      onExpand={onExpand}
      bodyRef={bodyRef}
      onBodyScroll={e => memory.setScroll(card.id, object, e.currentTarget.scrollTop)}
    >
      <div role="tabpanel" id={panelId} aria-labelledby={INSPECTOR_TITLE_ID} data-object={object}>
        {/* Liquid glass: "Tu tarjeta" — the card's own colors for every color row. */}
        <CardPaletteProvider value={cardPalette(card, effective)}>
          <ProfileConfigMenu object={object} card={card} baseColor={baseColor} linksFits={linksFits}
            buttonsFits={buttonsFits}
            canvas={canvas} onChange={onChange} goTo={goTo} />
        </CardPaletteProvider>
      </div>
    </InspectorShell>
    </CardTryOnContext.Provider>
  );
}
