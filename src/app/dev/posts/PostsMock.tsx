"use client";
/**
 * /dev/posts (solo dev y Preview): el escritor real con la fila «Diseños» y «Diseñar post».
 * ?v=composer → el escritor (como en el Feed) · ?v=design → abre «Diseñar post» de entrada · ?v=pro → Estudio Pro.
 */
import React, { useEffect, useState } from "react";
import { Composer } from "@/components/wall/WallParts";
import ProPanel from "@/components/pro/ProPanel";
import { ComposeSheet } from "@/components/wall/AvatarDock";
import { Paywall } from "@/components/pro/Paywall";
import { NetworkGrid } from "@/components/canvas/NetworkPicker";

export default function PostsMock() {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => { setV(new URLSearchParams(window.location.search).get("v") ?? "composer"); }, []);
  if (!v) return null;
  if (v === "pro") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><ProPanel mode="dock" top={40} right={40} bottom={40} onClose={() => {}} /></div>;
  if (v === "prophone") return <div style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 30%, #3a2f55, #121015)" }}><ProPanel mode="screen" bottom={84} onClose={() => {}} /></div>;
  if (v === "net") return <div style={{ minHeight: "100vh", background: "#121015", padding: 24 }}><div className="gf-win ml-glasswin" style={{ width: 380, padding: 14 }}><NetworkGrid onPick={() => {}} onCustom={() => {}} /></div></div>;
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
