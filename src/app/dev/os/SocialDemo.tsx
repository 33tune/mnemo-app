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
import { unknownAuthor } from "@/lib/wallAuthors";

const at = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const who = (handle: string) => ({ ...unknownAuthor(`u-${handle}`), handle, name: handle });
const AVISOS: import("@/lib/wall").ActivityItem[] = [
  { kind: "like", postId: "1", wallHandle: "lunita", body: "le gustó tu post: «hoy estrené la card»", at: at(0.2), actor: who("mora") },
  { kind: "favorite", postId: "", wallHandle: "", body: "te agregó a favoritos", at: at(1), actor: who("tomi") },
  { kind: "reply", postId: "2", wallHandle: "lunita", body: "te respondió: «quedó hermosa»", at: at(3), actor: who("juli") },
  { kind: "wall", postId: "3", wallHandle: "lunita", body: "escribió en tu muro: «bienvenida»", at: at(5), actor: who("nico") },
  { kind: "repost", postId: "4", wallHandle: "lunita", body: "hoy estrené la card", at: at(9), actor: who("sofi") },
  { kind: "favorite", postId: "", wallHandle: "", body: "te agregó a favoritos", at: at(20), actor: who("luz"), mutual: true },
];

export function SocialDemo() {
  const [open, setOpen] = useState<null | "desk" | "phone">(null);
  const [view, setView] = useState<SocialView>("feed");
  const [notices, setNotices] = useState(false);
  const pick = (v: SocialView) => { setNotices(false); setView(v); };
  const [vw, setVw] = useState(1280);
  useEffect(() => { const on = () => setVw(window.innerWidth); on(); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <MlButton onClick={() => setOpen("desk")}>Abrir Social (compu)</MlButton>
      <MlButton onClick={() => setOpen("phone")}>Abrir Social (celular)</MlButton>
      <div className="gf-win" data-testid="discover-strip" style={{ width: 390, maxWidth: "100%", padding: 12, borderRadius: 16 }}><Discover layout="strip" onMore={() => {}} /></div>
      <ProfilePeekHost phone={vw < 700} />
      {open === "desk" && (
        <DeskSocial view={view} onView={pick} unread={3} onNotices={() => setNotices(n => !n)} notices={notices} noticesDemo={AVISOS} salas top={40} bottom={20} viewportW={vw} onClose={() => setOpen(null)} />
      )}
      {open === "phone" && (
        <>
          <PhoneSocial view={view} onView={pick} unread={3} onNotices={() => setNotices(n => !n)} notices={notices} noticesDemo={AVISOS} salas bottom={0} />
          <button type="button" onClick={() => setOpen(null)} style={{ position: "fixed", zIndex: 2147481070, left: 10, bottom: 10 }}>Cerrar demo</button>
        </>
      )}
    </div>
  );
}
