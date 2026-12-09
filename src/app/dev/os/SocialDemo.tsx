"use client";
/**
 * /dev/os — Etapa 4a: Social unificado. La ventana de la compu (Feed · Explorar · Salas, campana, Descubrir en columna)
 * y la pantalla del celular (Descubrir en tira). Etapa 4b: tocar una card abre la vista previa (puente). Sin sesión: el Feed pide iniciar sesión; las cards salen de /api/explore.
 */
import React, { useEffect, useState } from "react";
import { MlButton } from "@/ui/os";
import { DeskSocial } from "@/components/os/DeskSocial";
import { PhoneSocial, type SocialView } from "@/components/os/PhoneSocial";
import { Discover } from "@/components/feed/Discover";
import { ProfilePeekHost } from "@/components/os/ProfilePeek";

export function SocialDemo() {
  const [open, setOpen] = useState<null | "desk" | "phone">(null);
  const [view, setView] = useState<SocialView>("feed");
  const [vw, setVw] = useState(1280);
  useEffect(() => { const on = () => setVw(window.innerWidth); on(); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <MlButton onClick={() => setOpen("desk")}>Abrir Social (compu)</MlButton>
      <MlButton onClick={() => setOpen("phone")}>Abrir Social (celular)</MlButton>
      <div className="gf-win" data-testid="discover-strip" style={{ width: 390, maxWidth: "100%", padding: 12, borderRadius: 16 }}><Discover layout="strip" onMore={() => {}} /></div>
      <ProfilePeekHost phone={vw < 700} />
      {open === "desk" && (
        <DeskSocial view={view} onView={setView} unread={3} onNotices={() => {}} salas top={40} bottom={20} viewportW={vw} onClose={() => setOpen(null)} />
      )}
      {open === "phone" && (
        <>
          <PhoneSocial view={view} onView={setView} unread={3} onNotices={() => {}} salas bottom={0} />
          <button type="button" onClick={() => setOpen(null)} style={{ position: "fixed", zIndex: 2147481070, left: 10, bottom: 10 }}>Cerrar demo</button>
        </>
      )}
    </div>
  );
}
