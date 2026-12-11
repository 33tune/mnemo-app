"use client";
/** /dev/alma — las piezas reales de Alma, con los datos de la cuenta que mira (o los que devuelva la base). */
import React, { useEffect, useState } from "react";
import { DeskDock } from "@/components/os/DeskDock";
import { AlmaHost, AlmaOrb, useAlmaDock } from "@/components/alma/AlmaHost";
import { AlmaBack, AlmaTitleChip } from "@/components/alma/AlmaParts";

export default function AlmaDemo() {
  const [view, setView] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { const q = new URLSearchParams(location.search); setView(q.get("view") ?? "desk"); setOpen(q.get("open") === "1"); }, []);
  const dock = useAlmaDock(view === "desk");
  if (!view) return null;
  const bg: React.CSSProperties = { position: "fixed", inset: 0, background: "radial-gradient(80% 60% at 50% 30%, #3b3f4d, #121015)" };
  if (view === "back") {
    const user = new URLSearchParams(location.search).get("user") ?? "";
    return (
      <div style={bg}>
        <div className="ml" style={{ position: "absolute", left: "50%", top: 30, transform: "translateX(-50%)", width: 366, height: 578, borderRadius: 18, overflow: "hidden", display: "flex", flexDirection: "column",
          background: "linear-gradient(#6d6f78, #2b2c33)", boxShadow: "0 20px 60px rgba(0,0,0,.6)" }}>
          <div style={{ height: 56 }} />
          <div style={{ flex: 1, overflowY: "auto" }}><AlmaBack userId={user} /></div>
        </div>
      </div>
    );
  }
  if (view === "chips") {
    const ids = (new URLSearchParams(location.search).get("users") ?? "").split(",").filter(Boolean);
    return (
      <div style={{ ...bg, padding: 24, display: "flex", flexDirection: "column", gap: 14, color: "#fff", font: "600 13px system-ui" }}>
        {ids.map(id => <div key={id} style={{ display: "flex", alignItems: "center", gap: 6 }}>@cuenta <AlmaTitleChip userId={id} /> <span style={{ opacity: .6 }}>3 h</span></div>)}
      </div>
    );
  }
  const phone = view === "phone";
  return (
    <div style={bg}>
      {phone
        ? <AlmaOrb top="96px" onOpen={() => setOpen(true)} />
        : <DeskDock open={{ inicio: !open, alma: open }} onRun={id => { if (id === "alma") setOpen(o => !o); }} salas widgets mac alma={dock} />}
      {open && <AlmaHost open phone={phone} onClose={() => setOpen(false)} />}
    </div>
  );
}
