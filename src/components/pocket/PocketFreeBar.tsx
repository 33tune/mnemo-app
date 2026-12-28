"use client";
/**
 * Pocket OS libre: the bar at the bottom while editing the Inicio (2026-12-24). With nothing picked: add a widget, a
 * note or a sticker, and the theme (Personalizar). With something picked: what can be done with it. Everything saves on
 * its own; «Deshacer» goes back one step.
 */
import React, { useRef, useState } from "react";
import { DECO_NOTE_MAX, MAX_DECO, SIZES, addCell, decoSide, ownDeco, sizeTo, type Deco, type DecoNote, type DecoSticker } from "@/lib/pocketFree";
import type { PocketWidget } from "@/lib/pocketOs";
import { PAPERS } from "@/lib/noteIt";
import { uploadToStorage } from "@/lib/storage";
import { fileFromSrc, myUserId, sizeOfSrc, usableAsIs } from "@/lib/boardPick";
import { myLimits, myPremiumNow, myProNow, useMyPremium } from "@/lib/pro";
import { openPaywall } from "@/components/pro/Paywall";
import { ASSET } from "@/lib/siteAsset";
import { SAMPLE_STICKERS } from "@/components/canvas/ProfileStickersMenu";
import { BoardPickSheet } from "@/components/feed/Fragments";
import { Icon } from "./pocketUi";
import type { FreeCtl } from "./PocketFree";
import SideScroll from "@/components/ui/SideScroll";

type Ico = React.ComponentProps<typeof Icon>["n"];
export interface BarWidget { id: PocketWidget; label: string; icon: Ico }
const newId = () => crypto.randomUUID().slice(0, 8);

export default function PocketFreeBar({ free, widgets, hidden, startPanel, onAddWidget, onRemoveWidget, onStyle, onUndo, onReset, onDone }: {
  free: FreeCtl; widgets: BarWidget[]; /** Taken away before: visits do not see them. */ hidden: readonly string[]; startPanel?: "widgets";
  onAddWidget: (id: PocketWidget, lay: FreeCtl["lay"]) => void; onRemoveWidget: (id: PocketWidget) => void;
  onStyle: () => void; onUndo?: () => void; onReset: () => void; onDone: () => void;
}) {
  const edit = free.edit!;
  const premium = useMyPremium();
  const [panel, setPanel] = useState<"widgets" | "stickers" | null>(startPanel ?? null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [boards, setBoards] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const decoRef = useRef(free.deco); decoRef.current = free.deco;
  const say = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(m => (m === t ? null : m)), 2600); };

  const wid = edit.sel?.startsWith("w:") ? (edit.sel.slice(2) as PocketWidget) : null;
  const w = wid ? widgets.find(x => x.id === wid) : undefined, cell = wid ? free.lay[wid] : undefined;
  const d = edit.sel?.startsWith("d:") ? free.deco.find(x => x.id === edit.sel!.slice(2)) : undefined;

  const put = (x: Deco) => { edit.setDeco([...decoRef.current, x]); setPanel(null); edit.select(`d:${x.id}`); };
  const change = (patch: Partial<DecoNote> | Partial<DecoSticker>) => { if (d) edit.setDeco(free.deco.map(x => (x.id === d.id ? { ...x, ...patch } as Deco : x))); };
  // Each new one a little lower than the last, so they never hide each other.
  const spot = () => { const n = ownDeco(decoRef.current).length % 5; return { x: 500, y: 380 + n * 50 }; };
  const room = () => { if (ownDeco(decoRef.current).length < MAX_DECO) return true; say(`Hasta ${MAX_DECO} entre notitas y stickers`); return false; };
  const addNote = () => { if (room()) put({ k: "n", id: newId(), ...spot(), w: 300, t: "", c: "yellow" }); };
  /** The account's sticker limit (the same number as the card's). */
  const stickerRoom = () => {
    if (!myPremiumNow()) { openPaywall("pocketStickers"); return false; }
    if (!room()) return false;
    const max = myLimits().stickers;
    if (decoRef.current.filter(x => x.k === "s").length < max) return true;
    if (!myProNow()) openPaywall("stickers"); else say(`Hasta ${max} stickers en tu pocket`);
    return false;
  };
  const putSticker = (src: string, nw: number, nh: number) => {
    const a = Math.max(0.1, Math.min(10, nh / Math.max(1, nw)));
    put({ k: "s", id: newId(), ...spot(), w: a > 1.4 ? 240 : 340, a: Math.round(a * 1000) / 1000, src });
  };
  const fromSrc = async (src: string) => {
    setBoards(false);
    if (!stickerRoom()) return;
    setBusy(true);
    try {
      const me = await myUserId();
      let url = src.split("?")[0];
      if (me && !usableAsIs(url, me)) url = (await uploadToStorage(await fileFromSrc(url))).publicUrl;
      const s = await sizeOfSrc(url);
      putSticker(url, s.w, s.h);
    } catch { say("No se pudo agregar el sticker"); }
    setBusy(false);
  };
  const fromFile = async (f: File | undefined) => {
    if (!f || !stickerRoom()) return;
    setBusy(true);
    try {
      const { publicUrl } = await uploadToStorage(f);
      const s = await sizeOfSrc(publicUrl);
      putSticker(publicUrl, s.w, s.h);
    } catch { say("No se pudo subir la imagen"); }
    setBusy(false);
  };
  const size = (k: keyof typeof SIZES) => {
    const n = wid && sizeTo(free.lay, wid, k);
    if (n) edit.setLay(n); else say("No entra: achica o quita otro widget");
  };
  const has = (id: PocketWidget) => (id === "notes" ? free.deco.some(x => x.k === "p") : !!free.lay[id]);
  const addWidget = (id: PocketWidget) => {
    if (id === "notes") { onAddWidget(id, free.lay); return; }
    const n = addCell(free.lay, id);
    if (!n) { say("No queda lugar: achica o quita otro widget"); return; }
    onAddWidget(id, n);
  };
  const isSize = (k: keyof typeof SIZES) => !!cell && cell[2] === SIZES[k][0] && cell[3] === SIZES[k][1];
  const title = msg ?? (busy ? "Subiendo…" : w ? w.label : d ? (d.k === "p" ? "Note it" : d.k === "n" ? "Notita" : "Sticker") : panel === "widgets" ? "Toca para poner o quitar" : panel === "stickers" ? (premium ? "Agregar un sticker" : "Stickers · con Premium") : "Arrastra lo que quieras mover");
  const closable = !!w || !!d || !!panel;

  return (
    <div className="pf-bar" role="toolbar" aria-label="Editar tu pocket" data-pocket-bar="">
      <div className="pf-bar__top">
        {closable
          ? <button type="button" className="pf-ic" onClick={() => { setPanel(null); edit.select(null); }} aria-label="Volver"><Icon n="back" s={18} w={2.2} /></button>
          : <button type="button" className="pf-ic" onClick={onUndo} disabled={!onUndo} aria-label="Deshacer"><Icon n="undo" s={18} w={2.2} /></button>}
        <span className="pf-bar__t" role="status">{title}</span>
        <button type="button" className="pf-done" onClick={onDone}>Listo</button>
      </div>
      {w ? (
        <div className="pf-row">
          <div className="pf-seg" role="group" aria-label="Tamaño">
            {([["s", "Ícono"], ["m", "Mediano"], ["l", "Grande"]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={isSize(k)} onClick={() => size(k)}>{t}</button>)}
          </div>
          <button type="button" className="pf-btn pf-btn--sm" onClick={() => { edit.select(null); onRemoveWidget(w.id); }}><Icon n="close" s={15} w={2.4} />Quitar</button>
        </div>
      ) : d ? (
        <div className="pf-row">
          {d.k === "n" && <>
            <input className="pf-in" value={d.t} maxLength={DECO_NOTE_MAX} placeholder="Escribe tu notita" aria-label="Texto de la notita" onChange={e => change({ t: e.target.value })} />
            <span className="pf-papers" role="radiogroup" aria-label="Color del papel">
              {PAPERS.map(p => <button key={p.id} type="button" role="radio" aria-checked={d.c === p.id} aria-label={p.label} style={{ background: p.bg }} onClick={() => change({ c: p.id })} />)}
            </span>
          </>}
          {d.k !== "n" && <button type="button" className="pf-btn pf-btn--sm" disabled={!d.r} onClick={() => change({ r: undefined })}><Icon n="undo" s={15} w={2.2} />Enderezar</button>}
          {d.k === "s" && <button type="button" className="pf-btn pf-btn--sm" onClick={() => edit.setDeco(decoSide(free.deco, d.id, !d.b))}><Icon n="apps" s={15} w={2.2} />{d.b ? "Delante" : "Detrás"}</button>}
          {d.k === "p" ? <button type="button" className="pf-btn pf-btn--sm" onClick={() => { edit.select(null); onRemoveWidget("notes"); }}><Icon n="close" s={15} w={2.4} />Quitar</button>
          : <button type="button" className={d.k === "n" ? "pf-ic" : "pf-btn pf-btn--sm"} aria-label="Borrar" onClick={() => { edit.select(null); edit.setDeco(free.deco.filter(x => x.id !== d.id)); }}><Icon n="trash" s={16} w={2} />{d.k === "s" && "Borrar"}</button>}
        </div>
      ) : panel === "widgets" ? (
        <div className="pf-wg" role="group" aria-label="Widgets de tu inicio">
          {widgets.map(x => { const on = has(x.id) && !hidden.includes(x.id); return (
            <button key={x.id} type="button" aria-pressed={on} onClick={() => (on ? onRemoveWidget(x.id) : has(x.id) ? onAddWidget(x.id, free.lay) : addWidget(x.id))}>
              <Icon n={x.icon} s={22} w={1.9} /><span>{x.label}</span><i aria-hidden="true"><Icon n={on ? "check" : "plus"} s={12} w={3} /></i>
            </button>); })}
          <p className="pf-wg__note">Al quitar uno, tus visitas dejan de verlo. El Muro sigue en el menú.</p>
          <button type="button" className="pf-wg__reset" onClick={() => { setPanel(null); onReset(); }}><Icon n="undo" s={16} w={2} />Volver al orden original</button>
        </div>
      ) : panel === "stickers" ? (
        <SideScroll className="pf-row pf-row--scroll">
          <button type="button" className="pf-btn" disabled={busy} onClick={() => { if (stickerRoom()) file.current?.click(); }}><Icon n="plus" s={18} w={2} />Subir</button>
          <button type="button" className="pf-btn" disabled={busy} onClick={() => { if (stickerRoom()) setBoards(true); }}><Icon n="board" s={18} w={2} />MyBoard</button>
          {SAMPLE_STICKERS.map(s => (
            <button key={s.id} type="button" className="pf-btn pf-btn--pic" aria-label={s.label} onClick={() => { if (stickerRoom()) putSticker(`${ASSET}/editor/stickers/${s.id}.webp`, s.w, s.h); }}>
              <img src={`${ASSET}/editor/stickers/${s.id}.webp`} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </SideScroll>
      ) : (
        <div className="pf-row pf-row--main">
          <button type="button" className="pf-btn" onClick={() => setPanel("widgets")}><Icon n="apps" s={18} w={2} />Widgets</button>
          <button type="button" className="pf-btn" onClick={addNote}><Icon n="notes" s={18} w={2} />Notita</button>
          <button type="button" className="pf-btn" onClick={() => setPanel("stickers")}><Icon n="star" s={18} w={2} />Stickers</button>
          <button type="button" className="pf-btn" onClick={onStyle}><Icon n="settings" s={18} w={1.8} />Estilo</button>
        </div>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={e => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
      {boards && <BoardPickSheet title="Sticker desde MyBoard" onClose={() => setBoards(false)} onPick={src => { void fromSrc(src); }} />}
    </div>
  );
}
