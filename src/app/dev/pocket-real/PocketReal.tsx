"use client";
/**
 * ?l=dock|mosaico|kawaii|grilla|fotoblog|aero · ?dark=1 · ?c=%23000000 (color del tema) · ?wp=N (fondo del tema)
 * ?news=desk|phone (el aviso de novedades) · ?ink=%23000000 (Dock: color de letra) · ?bg=%23000000 (Dock: fondo propio) · ?th=light|dark (Dock) · ?s=settings|home
 * Lo que se edita queda solo en esta página (no se guarda nada). &visit=1 = como lo ve una visita.
 */
import React, { useEffect, useState } from "react";
import PocketOS from "@/components/pocket/PocketOS";
import { useWall } from "@/hooks/useWall";
import { _devSetMyPlan } from "@/lib/pro";
import type { ProfileCardData } from "@/types";
import UpdateNews from "@/components/canvas/UpdateNews";

const OWNER = "4bb24f77-55e9-4527-bf54-5483f7269228"; // @nico (público)

export default function PocketReal() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(location.search)); _devSetMyPlan("pro", true); }, []);
  const [edits, setEdits] = useState<Partial<ProfileCardData>>({});
  const w = useWall(OWNER, true, false);
  if (!q) return null;
  // ?news=desk|phone: el aviso de novedades (no guarda que se vio: el cierre solo lo oculta en el banco).
  if (q.get("news")) return <div style={{ minHeight: "100vh", background: "#3a3d44" }}><UpdateNews phone={q.get("news") === "phone"} onClose={() => {}} onOpenBack={() => {}} /></div>;
  const l = q.get("l") ?? "dock";
  const bg = q.get("bg"), ink = q.get("ink");
  const os = l === "dock" ? undefined : { [l]: { ...(q.get("dark") ? { dark: q.get("dark") === "1" } : {}), ...(q.get("c") ? { c: q.get("c") } : {}), ...(q.get("wp") ? { wp: +q.get("wp")! } : {}) } };
  const card = {
    id: "c1", handle: "nico", name: "nico", photo: "", x: 0, y: 0, w: 360, h: 560,
    pocket: { l, ...(os ? { os } : {}), ...(bg ? { wp: "own" } : {}), ...(q.get("th") ? { th: q.get("th") } : {}) },
    commentsBox: { ...(bg ? { bg } : {}), ...(ink ? { color: ink } : {}) },
    ...edits,
  } as unknown as ProfileCardData;
  const light = !!bg && /^#(f|e|d|c)/i.test(bg);
  return (
    <div style={{ minHeight: "100vh", background: "#2a2a30", display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", width: 380, height: 600, borderRadius: 28, overflow: "hidden", background: bg ?? "#151517" }}>
        <PocketOS card={card} ownerUserId={OWNER} ownerHandle="nico" own={!q.get("visit")} ownerPremium ownerPlayer={false} w={w} count={0}
          wallInk={ink ?? (light ? "#17151c" : "#F5F5F7")} wallBg={bg ?? "#151517"} wallAccent="#c6ff3a" backLight={light}
          resources={[]} onPatch={q.get("visit") ? undefined : x => setEdits(e => ({ ...e, ...x }))} onFlip={() => {}} startApp={(q.get("s") ?? "settings") === "settings" ? "settings" : undefined} />
      </div>
    </div>
  );
}
