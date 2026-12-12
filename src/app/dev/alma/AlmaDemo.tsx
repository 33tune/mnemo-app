"use client";
/** /dev/alma — las piezas reales de Alma con los datos que devuelva la base (o simulados en las capturas). */
import React, { useEffect, useState } from "react";
import { DeskDock } from "@/components/os/DeskDock";
import { AlmaHost, useAlmaDock } from "@/components/alma/AlmaHost";
import { AlmaBack, AlmaTitleChip } from "@/components/alma/AlmaParts";

/** Un dorso de card de mentira (mismo tamaño y pestañas que WallPanel) para ver el bloque Alma en su lugar. */
function FakeBack({ user, own, w, h }: { user: string; own: boolean; w: number; h: number }) {
  const pill = (on: boolean): React.CSSProperties => ({ height: 32, padding: "0 14px", borderRadius: 999, border: "none", font: "650 13px var(--ml-font)",
    color: on ? "#121015" : "#F5F5F7", background: on ? "linear-gradient(180deg,#FFFFFF,#E9E9EE)" : "rgba(28,26,32,.42)",
    boxShadow: on ? "inset 0 1px 0 #fff, 0 2px 8px rgba(0,0,0,.25)" : "inset 0 0 0 1px rgba(255,255,255,.14)" });
  return (
    <div className="ml" style={{ width: w, height: h, borderRadius: 22, overflow: "hidden", display: "flex", flexDirection: "column", color: "#F5F5F7",
      background: "linear-gradient(160deg,#5b4a78,#2a2433 55%,#1b1822)", boxShadow: "0 0 0 1px rgba(255,255,255,.18), 0 24px 70px rgba(0,0,0,.6)" }}>
      <div style={{ display: "flex", gap: 6, padding: "14px 12px 10px 14px", alignItems: "center" }}>
        <button style={pill(false)}>Muro</button><button style={pill(true)}>Alma</button>{own && <button style={pill(false)}>Avisos</button>}
        <span style={{ flex: 1 }} />
        <span style={{ width: 34, height: 34, borderRadius: 17, background: "rgba(28,26,32,.42)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)" }} />
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "10px 0 12px" }}>
        <AlmaBack userId={user} own={own} />
        <div style={{ padding: "4px 14px", font: "700 10.5px var(--ml-font)", letterSpacing: ".08em", textTransform: "uppercase", opacity: .6 }}>Fragmentos</div>
      </div>
    </div>
  );
}

export default function AlmaDemo() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { const v = new URLSearchParams(location.search); setQ(v); setOpen(v.get("open") === "1"); }, []);
  const view = q?.get("view") ?? "desk";
  const dock = useAlmaDock(!!q && view === "desk");
  if (!q) return null;
  const bg: React.CSSProperties = { position: "fixed", inset: 0, background: "radial-gradient(80% 60% at 50% 30%, #3b3f4d, #121015)" };
  const tab = q.get("tab") === "titles" ? "titles" : "stats";
  if (view === "back") {
    const phone = q.get("phone") === "1";
    return (
      <div style={{ ...bg, display: "grid", placeItems: "center" }}>
        <FakeBack user={q.get("user") ?? "x"} own={q.get("own") === "1"} w={phone ? 366 : 420} h={phone ? 640 : 660} />
      </div>
    );
  }
  if (view === "chips") {
    return (
      <div style={{ ...bg, padding: 24, display: "flex", flexDirection: "column", gap: 14, color: "#fff", font: "600 13px system-ui" }}>
        {(q.get("users") ?? "").split(",").filter(Boolean).map(id => <div key={id} style={{ display: "flex", alignItems: "center", gap: 6 }}>@cuenta <AlmaTitleChip userId={id} /> <span style={{ opacity: .6 }}>3 h</span></div>)}
      </div>
    );
  }
  const phone = view === "phone";
  return (
    <div style={bg}>
      {!phone && <DeskDock open={{ inicio: !open, alma: open }} onRun={id => { if (id === "alma") setOpen(o => !o); }} salas widgets mac alma={dock} />}
      {open && <AlmaHost open phone={phone} startTab={tab} onClose={() => setOpen(false)} />}
    </div>
  );
}
