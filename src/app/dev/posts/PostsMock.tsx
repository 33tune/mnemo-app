"use client";
/**
 * /dev/posts (solo dev y Preview): el escritor real con la fila «Diseños» y «Diseñar post».
 * ?v=composer → el escritor (como en el Feed) · ?v=design → abre «Diseñar post» de entrada · ?v=pro → Estudio Pro.
 */
import React, { useEffect, useState } from "react";
import { Composer } from "@/components/wall/WallParts";
import ProPanel from "@/components/pro/ProPanel";
import { ComposeSheet } from "@/components/wall/AvatarDock";
import { Paywall, PaywallHost } from "@/components/pro/Paywall";
import { NetworkGrid } from "@/components/canvas/NetworkPicker";
import { NoteIt } from "@/components/noteit/NoteIt";
import type { NoteBoard } from "@/lib/noteIt";

export default function PostsMock() {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => { setV(new URLSearchParams(window.location.search).get("v") ?? "composer"); }, []);
  if (!v) return null;
  if (v === "pro") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><ProPanel mode="dock" top={40} right={40} bottom={40} onClose={() => {}} /></div>;
  if (v === "prophone") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><ProPanel mode="screen" bottom={84} onClose={() => {}} /></div>;
  if (v === "noteit-locked") return <div style={{ minHeight: "100vh", background: "#121015" }}><NoteIt owner="x" ownerHandle="nico" isOwner phone={false} top={64} bottom={100} demo={{ mode: "open", locked: true, shown: true, notes: [] }} /><PaywallHost /></div>;
  if (v === "noteit" || v === "noteit-owner") {
    const wave = (y: number, c: string, w: number) => ({ c, w, p: Array.from({ length: 30 }, (_, k) => [60 + k * 16, y + Math.sin(k / 3) * 40]).flat() });
    const demo: NoteBoard = { mode: "open", shown: true, pending: 1, trialEnd: new Date(Date.now() + 2.2 * 86400e3).toISOString(), notes: [
      { id: "a", author: "u1", handle: "luna", paper: "pink", body: "me encanta tu sala", strokes: [wave(200, "#ff2d55", 6), wave(300, "#9b5cf6", 11)], tilt: -3, approved: true, at: new Date(Date.now() - 3600e3).toISOString() },
      { id: "b", author: "u2", handle: "toto", paper: "yellow", body: "", strokes: [wave(260, "#2f86f6", 18)], tilt: 4, approved: false, at: new Date(Date.now() - 86400e3).toISOString() },
      { id: "c", author: "u3", handle: "geral", paper: "blue", body: "holaa", strokes: [], tilt: 1, approved: true, at: new Date(Date.now() - 3 * 86400e3).toISOString() },
    ] };
    return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><NoteIt owner="x" ownerHandle="nico" isOwner={v === "noteit-owner"} phone={false} top={64} bottom={100} demo={demo} /></div>;
  }
  if (v === "net") return <div style={{ minHeight: "100vh", background: "#121015", padding: 24 }}><div className="gf-win ml-glasswin" style={{ width: 380, padding: 14 }}><NetworkGrid onPick={() => {}} onCustom={() => {}} /></div></div>;
  if (v === "paywall-pets") return <div style={{ minHeight: "100vh", background: "#121015" }}><Paywall reason="pets" onClose={() => {}} /></div>;
  if (v === "paywall") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><Paywall reason="music" onClose={() => {}} /></div>;
  if (v === "sheet") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><ComposeSheet meId="00000000-0000-0000-0000-000000000000" left={24} bottom={110} onClose={() => {}} /></div>;
  return (
    <div style={{ minHeight: "100vh", background: "#0e0d11", display: "grid", placeItems: "start center", padding: "40px 12px" }}>
      <div data-shot style={{ width: "min(560px, 100%)", padding: 14, borderRadius: 22, background: "#141318", color: "#f4f2f7", boxShadow: "0 24px 60px rgba(0,0,0,.5)" }}>
        <Composer ink="#f4f2f7" accent="#C6F432" wallBg="#141318" lima placeholder="¿Qué estás pensando?" autoFocus startDesign={v === "design"}
          onSend={async () => "Solo una prueba: no se publica nada."} />
      </div>
    </div>
  );
}
