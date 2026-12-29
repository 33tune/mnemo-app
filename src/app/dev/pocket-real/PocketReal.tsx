"use client";
/**
 * ?l=dock|mosaico|kawaii|grilla|fotoblog|aero · ?dark=1 · ?c=%23000000 (color del tema) · ?wp=N (fondo del tema)
 * ?news=desk|phone (el aviso de novedades) · ?ink=%23000000 (Dock: color de letra) · ?bg=%23000000 (Dock: fondo propio) · ?th=light|dark (Dock) · ?s=settings|home
 * &skin=… (&sc, &sv) = el reproductor con canciones de muestra · &lay={"mp3":[x,y,w,h],…} = la disposición
 * &closed=1 = el dorso cerrado a las visitas (aviso con «Activar»)
 * &free=1 = dueña sin Premium (prueba y paywall).
 * Lo que se edita queda solo en esta página (no se guarda nada). &visit=1 = como lo ve una visita.
 */
import React, { useEffect, useState } from "react";
import PocketOS from "@/components/pocket/PocketOS";
import { useWall } from "@/hooks/useWall";
import { _devSetMyPlan } from "@/lib/pro";
import type { ProfileCardData } from "@/types";
import UpdateNews from "@/components/canvas/UpdateNews";

const OWNER = "4bb24f77-55e9-4527-bf54-5483f7269228"; // @nico (público)

/** &demo=1: a decorated Inicio that goes on below the first screen. */
const DEMO = {
  lay: { wall: [0, 0, 12, 6], board: [0, 6, 6, 6], notes: [6, 6, 6, 4], mp3: [6, 10, 6, 4], friends: [0, 12, 6, 4] },
  deco: [{ id: "n1", k: "n", t: "bienvenidos a mi pocket", c: "pink", x: 740, y: 985, w: 300 }, { id: "n2", k: "n", t: "pasé a saludar!!", c: "blue", x: 230, y: 1080, w: 330 }, { id: "n3", k: "n", t: "me encanta tu card", c: "yellow", x: 760, y: 1220, w: 280 }, { id: "s1", k: "s", src: "/editor/stickers/star.webp", a: 0.89, x: 300, y: 1230, w: 260 }],
};
export default function PocketReal() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { const x = new URLSearchParams(location.search); setQ(x); if (x.get("free")) _devSetMyPlan(null, false); else _devSetMyPlan("pro", true); }, []);
  const [edits, setEdits] = useState<Partial<ProfileCardData>>({});
  const w = useWall(OWNER, true, false);
  if (!q) return null;
  // ?news=desk|phone: el aviso de novedades (no guarda que se vio: el cierre solo lo oculta en el banco).
  if (q.get("news")) return <div style={{ minHeight: "100vh", background: "#3a3d44" }}><UpdateNews phone={q.get("news") === "phone"} handle={q.get("h") ?? "nico"} founder onClose={() => {}} onInvite={() => {}} onStore={() => {}} /></div>;
  const l = q.get("l") ?? "dock";
  const bg = q.get("bg"), ink = q.get("ink");
  const os = l === "dock" ? undefined : { [l]: { ...(q.get("dark") ? { dark: q.get("dark") === "1" } : {}), ...(q.get("c") ? { c: q.get("c") } : {}), ...(q.get("wp") ? { wp: +q.get("wp")! } : {}) } };
  const card = {
    id: "c1", handle: "nico", name: "nico", photo: "", x: 0, y: 0, w: 360, h: 560,
    pocket: { l, ...(os ? { os } : {}), ...(bg ? { wp: "own" } : {}), ...(q.get("th") ? { th: q.get("th") } : {}) },
    commentsBox: { ...(q.get("closed") ? { hidden: true } : {}), ...(bg ? { bg } : {}), ...(ink ? { color: ink } : {}) },
    ...(q.get("demo") ? { pocket: { l, ...(os ? { os } : {}), ...DEMO } } : {}),
    // &skin=ipod|wmp|bb|min · &sc / &sv = sus opciones · &mp=x,y,w,h (celdas) con un Inicio de muestra
    ...(q.get("skin") ? { proPlayer: { on: true, skin: q.get("skin"), look: { [q.get("skin")!]: { c: q.get("sc") ?? undefined, v: q.get("sv") ?? undefined } },
      tracks: [{ id: "a", title: "Nettspend - FCK SWAG", src: "https://bench.local/a.mp3" }, { id: "b", title: "Otra canción", src: "https://bench.local/b.mp3" }] } } : {}),
    ...(q.get("lay") ? { pocket: { l, ...(os ? { os } : {}), lay: JSON.parse(q.get("lay")!) } } : {}),
    ...edits,
  } as unknown as ProfileCardData;
  const light = !!bg && /^#(f|e|d|c)/i.test(bg);
  return (
    <div style={{ minHeight: "100vh", background: "#2a2a30", display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", width: 380, height: 600, borderRadius: 28, overflow: "hidden", background: bg ?? "#151517" }}>
        <PocketOS card={card} ownerUserId={OWNER} ownerHandle="nico" own={!q.get("visit")} ownerPremium={!q.get("free")} ownerPlayer={false} w={w} count={0}
          wallInk={ink ?? (light ? "#17151c" : "#F5F5F7")} wallBg={bg ?? "#151517"} wallAccent="#c6ff3a" backLight={light}
          resources={[]} onPatch={q.get("visit") ? undefined : x => setEdits(e => ({ ...e, ...x }))} onFlip={() => {}} onLeave={q.get("visit") ? () => {} : undefined} startApp={(q.get("s") ?? "settings") === "settings" ? "settings" : undefined} />
      </div>
    </div>
  );
}
