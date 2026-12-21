"use client";
/**
 * Banco de prueba de los widgets de la sala (v2) con los componentes de producción: una sala de 2560 × 1440 a escala,
 * una card, la capa real (apps de Pocket OS, Note it y el reproductor, con manijas y menú) y el panel real de Widgets.
 * No escribe nada: los cambios quedan en esta página. Las apps leen el contenido PÚBLICO de la cuenta `?owner=` (como
 * cualquier visita) si el servidor tiene las variables de Supabase.
 *   ?l=mosaico|kawaii|grilla|fotoblog|aero|dock  &dk=0|1  &c=ff5c9a (acento)  &visit=1  &empty=1  &panel=0  &s=0.5 (escala)
 *   &tiny=1 (widgets chiquitos: se achican enteros, como la card)  &deco=1 (imágenes decorativas encima de los widgets)  &layers=1 (el panel Capas real, con imágenes, card y widgets)
 */
import React, { useEffect, useRef, useState } from "react";
import { RoomAppsLayer } from "@/components/roomapps/RoomApps";
import WidgetsPanel from "@/components/pro/WidgetsPanel";
import { PaywallHost } from "@/components/pro/Paywall";
import { _devSeedNotes } from "@/components/pocket/PocketNotes";
import { _devSetMyPlan, loadMyPro } from "@/lib/pro";
import { freeSpot, placeApp, widgetLayerId, widgetLayers, widgetOfLayerId, type RoomApp, type RoomAppId } from "@/lib/roomApps";
import LayersPanel, { type LayerRow } from "@/components/canvas/LayersPanel";
import { moveWithinLayer, reorder, setLayer, visualOrder, type LayerItem, type LayerPatch } from "@/lib/layerOrder";
import { roomBox } from "@/lib/roomBounds";
import type { NoteBoard } from "@/lib/noteIt";
import type { ProfileCardData, ProPlayer } from "@/types";

const OWNER = "4bb24f77-55e9-4527-bf54-5483f7269228"; // @nico (público)
const FRIENDS = ["8693d285-1fdf-43d7-a5a5-2ce35deaaacd", "55ade8a8-a304-41f0-ba4a-75f9f9d5d2d8", "109ee870-e37d-4bb4-a92d-6b2899ca2784",
  "c38e118b-70c6-4738-b021-9ab6c4b7765c", "193b54cb-df93-48e6-afc7-5bca4ebed7f0", "be5676d0-b45b-4a2c-8214-cd9589c9292c"];
const NOTES: NoteBoard = { mode: "open", shown: true, pending: 0, notes: [
  { id: "n1", author: "a1", handle: "kiwi", paper: "pink", body: "te quedó hermosa la sala", strokes: [], tilt: -2, approved: true, at: new Date().toISOString() },
  { id: "n2", author: "a2", handle: "mora", paper: "blue", body: "hola!", strokes: [], tilt: 3, approved: true, at: new Date().toISOString() },
  { id: "n3", author: "a3", handle: "toto", paper: "yellow", body: "", strokes: [], tilt: 1, approved: true, at: new Date().toISOString() },
] } as unknown as NoteBoard;
function silentWav(sec = 6): string {
  const rate = 8000, n = rate * sec, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

export default function RoomAppsLive() {
  const [ready, setReady] = useState(false);
  const [q] = useState(() => new URLSearchParams(typeof window !== "undefined" ? window.location.search : ""));
  const l = q.get("l") ?? "mosaico";
  const [card, setCard] = useState<ProfileCardData>(() => ({
    id: "c1", handle: "nico", name: "nico", photo: "", x: 1100, y: 440, w: 360, h: 560,
    commentsBox: { font: "DM Sans", accent: "#C6FF3A" }, bestFriends: FRIENDS,
    pocket: l === "dock" ? { wp: q.get("wp") ?? "negro" } : { l, os: { [l]: { ...(q.get("dk") ? { dk: q.get("dk") === "1" } : {}), ...(q.get("c") ? { c: `#${q.get("c")}` } : {}) } } },
    proPlayer: { on: true, skin: (q.get("skin") as ProPlayer["skin"]) ?? "ipod", tracks: [] },
  } as unknown as ProfileCardData));
  const small = q.get("small") === "1";
  const tiny = q.get("tiny") === "1";
  const [apps, setApps] = useState<RoomApp[]>(() => q.get("empty") ? [] : tiny ? [
    { id: "wall", x: 860, y: 520, w: 190, h: 220 }, { id: "board", x: 1500, y: 470, w: 180, h: 190 },
    { id: "friends", x: 1500, y: 700, w: 140, h: 140 }, { id: "notes", x: 940, y: 780, w: 90, h: 90 },
  ] : [
    small ? { id: "wall", x: 760, y: 420, w: 290, h: 360 } : { id: "wall", x: 640, y: 300, w: 400, h: 620 },
    small ? { id: "board", x: 1530, y: 420, w: 280, h: 300 } : { id: "board", x: 1530, y: 300, w: 460, h: 440 },
    { id: "friends", x: 1530, y: 780, w: 380, h: 340 },
    { id: "notes", x: 380, y: 760, w: 230, h: 230 },
  ]);
  const wrap = useRef<HTMLDivElement>(null);
  // ?deco=1: imágenes de la sala (como las del editor: zIndex + layer × 100), encima de los widgets por defecto.
  const [deco, setDeco] = useState(() => q.get("deco") === "1" ? apps.slice(0, 2).flatMap((a, i) => [
    { id: `tape${i}`, name: "Cinta washi", zIndex: 20 + i * 2, layer: 0 as 0 | 1 | 2, tape: true, x: a.x + a.w / 2 - 70, y: a.y - 22, w: 140, h: 40, rot: i ? 4 : -5 },
    { id: `fox${i}`, name: "Imagen", zIndex: 21 + i * 2, layer: 0 as 0 | 1 | 2, src: i ? "/mascot/fox-boba.webp" : "/mascot/fox-peek.webp",
      x: i ? a.x + a.w - 96 : a.x - 70, y: i ? a.y + a.h - 120 : a.y + a.h - 150, w: i ? 150 : 130, h: 0, rot: 0 },
  ]) : []);
  const [selLayer, setSelLayer] = useState<string | null>(null);
  useEffect(() => {
    _devSeedNotes(OWNER, NOTES);
    const song = silentWav();
    setCard(c => ({ ...c, proPlayer: { ...c.proPlayer!, x: tiny ? 1700 : 2050, y: tiny ? 470 : 330, ...(tiny ? { scale: 0.4 } : {}), tracks: [{ src: song + "#1", title: "Brillitos 2004" }, { src: song + "#2", title: "Nubes de cromo" }] } }));
    loadMyPro().finally(() => { _devSetMyPlan("founder", true); setReady(true); });
  }, []);
  if (!ready) return null;
  const S = Number(q.get("s") ?? 0.5), room = roomBox(card as unknown as { x: number; y: number; w: number; h: number });
  const visit = q.get("visit") === "1", panel = q.get("panel") !== "0" && !visit;
  const place = (id: RoomAppId, at?: { x: number; y: number }) => {
    const r = wrap.current?.getBoundingClientRect();
    const p = at && r ? { x: (at.x - r.left) / S, y: (at.y - r.top) / S } : freeSpot(apps, id, card, room);
    setApps(placeApp(apps, id, p.x, p.y, room));
  };
  const onPlayer = (next: ProPlayer | undefined) => setCard(c => ({ ...c, proPlayer: next }));
  return (
    <div style={{ minHeight: "100vh", background: "#15161a", fontFamily: "system-ui" }}>
      <div style={{ position: "absolute", left: 16, top: 16, width: room.w * S, height: room.h * S, overflow: "hidden", borderRadius: 14, boxShadow: "0 0 0 1px rgba(255,255,255,.1)" }}>
        <div ref={wrap} data-testid="room" style={{ position: "absolute", left: -room.x * S, top: -room.y * S, width: 4000, height: 3000, transform: `scale(${S})`, transformOrigin: "0 0" }}>
          <div style={{ position: "absolute", left: room.x, top: room.y, width: room.w, height: room.h,
            background: "radial-gradient(60% 70% at 50% 45%, #3b2d52 0%, #1d1830 55%, #0e0c16 100%)" }} />
          <div style={{ position: "absolute", zIndex: 0, left: card.x, top: card.y, width: card.w, height: card.h, borderRadius: 26, boxShadow: "0 30px 60px rgba(0,0,0,.5)",
            background: "linear-gradient(160deg,#ff9ec7,#8a6cff)" }} />
          <RoomAppsLayer apps={apps} card={card} ownerUserId={OWNER} ownerHandle="nico" own={!visit} room={room} scale={() => S}
            onChange={setApps} onOpen={() => {}} player={card.proPlayer?.on ? card.proPlayer : null} onPlayer={visit ? undefined : onPlayer} />
          {/* ?deco=1: room images (z = zIndex + layer × 100, like the editor's). A visitor's decoration has pointer-events: none
              (shouldImageIgnorePointerEvents), so the wall and the board still scroll and click under it. */}
          {deco.map(d => d.tape
            ? <span key={d.id} aria-hidden="true" style={{ position: "absolute", zIndex: d.zIndex + d.layer * 100, left: d.x, top: d.y, width: d.w, height: d.h, transform: `rotate(${d.rot}deg)`,
                background: "repeating-linear-gradient(45deg, rgba(255,214,232,.88) 0 10px, rgba(255,240,246,.88) 10px 20px)", boxShadow: "0 2px 6px rgba(0,0,0,.25)",
                pointerEvents: visit ? "none" : undefined, outline: selLayer === d.id ? "2px solid #2f8cff" : undefined }} />
            : <img key={d.id} aria-hidden="true" alt="" src={d.src} style={{ position: "absolute", zIndex: d.zIndex + d.layer * 100, width: d.w, left: d.x, top: d.y,
                pointerEvents: visit ? "none" : undefined, outline: selLayer === d.id ? "2px solid #2f8cff" : undefined }} />)}
        </div>
      </div>
      {q.get("layers") === "1" && (() => {
        const player = card.proPlayer?.on ? card.proPlayer : null;
        const wl = widgetLayers(apps, player, card);
        const items: LayerItem[] = [
          ...deco.map((d, i) => ({ id: d.id, kind: "image" as const, zIndex: d.zIndex, layer: d.layer, dom: i })),
          { id: "card", kind: "profile" as const, zIndex: 0, layer: 0 as const, dom: 50 },
          ...wl.map((w, i) => ({ id: widgetLayerId(w.key), kind: "widget" as const, zIndex: w.zIndex, layer: w.layer, dom: 100 + i })),
        ];
        const NAME: Record<string, string> = { wall: "Muro", board: "MyBoard", friends: "Amigos", notes: "Note it", player: "Reproductor MP3" };
        const rows: LayerRow[] = visualOrder(items).reverse().map(it => {
          const wk = widgetOfLayerId(it.id);
          if (wk) return { id: it.id, layer: it.layer, name: NAME[wk], detail: "Widget", widget: true, locked: wk === "player" ? undefined : !!apps.find(a => a.id === wk)?.pin };
          if (it.id === "card") return { id: it.id, layer: it.layer, name: "Card", detail: "@nico" };
          const d = deco.find(x => x.id === it.id)!;
          return { id: it.id, layer: it.layer, name: d.name, thumb: d.src, locked: false };
        });
        const apply = (ps: LayerPatch[]) => {
          const now = new Map(items.map(i => [i.id, i] as const));
          setDeco(ds => ds.map(d => { const p = ps.find(x => x.id === d.id); return p ? { ...d, ...p.patch } : d; }));
          const at = (p: LayerPatch) => ({ zIndex: p.patch.zIndex ?? now.get(p.id)!.zIndex, layer: p.patch.layer ?? now.get(p.id)!.layer });
          setApps(as => as.map(a => { const p = ps.find(x => x.id === widgetLayerId(a.id)); return p ? { ...a, ...at(p) } : a; }));
          const pp = ps.find(x => x.id === widgetLayerId("player"));
          if (pp && card.proPlayer) onPlayer({ ...card.proPlayer, ...at(pp) });
        };
        return (
          <LayersPanel items={items} rows={rows} selectedIds={new Set(selLayer ? [selLayer] : [])} onSelect={id => setSelLayer(id)}
            onReorder={(id, a) => apply(reorder(items, id, a))} onMove={(id, to) => apply(moveWithinLayer(items, id, to))} onSetLayer={(id, l) => apply(setLayer(items, id, l))}
            onToggleLock={() => {}} onClose={() => {}} returnFocusTo={() => null} top={14} width={320} mode="dock" collapsed={false} onExpand={() => {}} />
        );
      })()}
      {panel && <WidgetsPanel mode="dock" top={14} right={14} bottom={14} roomApps={apps} onPlace={place} onRoomApps={setApps}
        player={card.proPlayer} onPlayer={onPlayer} card={card} ownerUserId={OWNER} ownerHandle="nico" />}
      <PaywallHost />
    </div>
  );
}
