"use client";
/** Las ventanas de Insignias e Invitar en el editor (compu: a la derecha, la card se corre; celular: hoja y pantalla) y «Ganaste una insignia». */
import React, { useEffect, useRef, useState } from "react";
import { InspectorShell } from "@/ui";
import { StudioWindow } from "@/components/os/studio/StudioWindow";
import ProfileCard from "@/components/canvas/ProfileCard";
import { copyText } from "@/components/os/shellLogic";
import { shellToast } from "@/components/os/ShellToast";
import type { ProfileCardData } from "@/types";
import { badgeDef, badgeStates, fireNow, FRAME_FROM, LIGHT_FROM, shownBadges, type BadgeAct, type BadgeId, type BadgeLook, type BadgeStats } from "@/lib/badges";
import { useMyInvites } from "@/lib/badgesClient";
import { inviteUrl } from "@/lib/invite";
import { BadgeIcon } from "./BadgeIcon";
import { BadgesMenu } from "./BadgesMenu";
import { InviteStudio } from "./InviteStudio";

export type BadgesOpen = "badges" | "invite" | null;
/** Ancho de la ventana de la compu: deja a la vista la card entera. */
export const badgesWinW = (open: BadgesOpen, viewportW: number, cardW: number) => Math.max(400, Math.min(open === "invite" ? 880 : 760, viewportW - cardW - 72));
export const badgesSheetH = (tall: boolean, screenH: number) => Math.round(tall ? Math.min(screenH * 0.76, screenH - 150) : Math.min(470, screenH * 0.55));

const noop = () => {};
/** Su card de verdad, quieta y del tamaño que entre. */
export function StillCard({ card, ownerId, maxW, maxH }: { card: ProfileCardData; ownerId?: string; maxW: number; maxH: number }) {
  const s = Math.min(maxW / card.w, maxH / card.h, 1.25);
  return (
    <div style={{ width: card.w * s, height: card.h * s, position: "relative", flex: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: card.w, height: card.h, transform: `scale(${s})`, transformOrigin: "0 0" }}>
        <ProfileCard card={{ ...card, id: `still-${card.id}`, x: 0, y: 0, rotation: 0 }} isSel={false} draggingId={null} parallaxTransform="none" ownerUserId={ownerId}
          onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
      </div>
    </div>
  );
}
/** El fondo de una sala como imagen de CSS. */
export const roomCss = (wallpaper: string | null | undefined, color: string | undefined) => (wallpaper ? `url("${wallpaper.replace(/["\\\n]/g, "")}")` : `linear-gradient(${color || "#0a0a0c"}, ${color || "#0a0a0c"})`);

export function BadgesHost({ open, onOpen, phone, card, ownerId, handle, room, stats, premium, onLook, onAct, onPaywall, top, bottom, width, tall, onTall, screenH }: {
  open: BadgesOpen; onOpen: (o: BadgesOpen) => void; phone: boolean; card: ProfileCardData; ownerId?: string; handle: string; room: string; stats: BadgeStats; premium: boolean;
  onLook: (l: BadgeLook) => void; onAct: (a: BadgeAct) => void; onPaywall: () => void;
  top: number; bottom: number; width: number; tall: boolean; onTall: () => void; screenH: number;
}) {
  const inv = useMyInvites(open === "invite"), close = () => onOpen(null);
  if (!open) return null;
  const menu = <BadgesMenu stats={stats} look={card.badges ?? { on: [] }} onLook={onLook} onAct={onAct} />;
  const studio = inv.data
    ? <InviteStudio mode={phone ? "phone" : "desk"} handle={handle} look={inv.data.look} onLook={inv.setLook} room={room} card={wide => <StillCard card={card} ownerId={ownerId} maxW={wide ? 400 : 250} maxH={wide ? 560 : 340} />}
        people={inv.data.people} count={inv.data.count} top={stats.invitesTop} premium={premium} onPaywall={onPaywall} onClose={close} badges={card.badges} onBadges={onLook} saved={inv.data.saved} />
    : <p className="inv__wait" role="status">Cargando…</p>;
  if (phone) return open === "badges"
    ? <StudioWindow title="Insignias" icon="badge" tabs={[]} tab="" onTab={noop} height={badgesSheetH(tall, screenH)} tall={tall} onTall={onTall} fine={null} onFine={noop} onClose={close}>{menu}</StudioWindow>
    : <div data-mnemo-ui="" className="ml inv__screen" role="dialog" aria-modal="true" aria-label="Invitar">{studio}</div>;
  return (
    <InspectorShell key={open} title={open === "badges" ? "Insignias" : "Invitar"} icon="sparkles" onClose={close} returnFocusTo={() => null} top={top} bottom={bottom} width={width} mode="dock" collapsed={false} onExpand={noop}>
      {open === "badges" ? menu : studio}
    </InspectorShell>
  );
}

const PRIZE: Record<number, string> = { 2: "Te ganaste un marco para tus posts.", 3: "Te ganaste el marco con fuego y la luz para tu card.", 4: "Te ganaste el fuego azul y Premium de por vida.", 5: "Te ganaste el fuego blanco.", 6: "Te ganaste el fuego dorado." };
/** «Ganaste…»: una ventana, aunque sean varias. `first` = las que ya tenía cuando esto salió. */
export function WonDialog({ arts, first, stats, look, handle, phone, onLook, onSee, onClose }: {
  arts: string[]; first: boolean; stats: BadgeStats; look: BadgeLook | undefined; handle: string; phone: boolean; onLook: (l: BadgeLook) => void; onSee: () => void; onClose: () => void;
}) {
  const btn = useRef<HTMLButtonElement>(null), one = !first && arts.length === 1 ? arts[0] : null;
  const id = one?.split("-")[0] as BadgeId | undefined, st = id ? badgeStates(stats).find(b => b.id === id) : undefined, off = !!id && !(look?.on ?? []).includes(id);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const title = !one ? (first ? `Tienes ${arts.length} ${arts.length === 1 ? "insignia" : "insignias"}` : `Ganaste ${arts.length} insignias`)
    : st && (st.level ?? 0) > 1 ? `Tu insignia de ${st.name} subió al nivel ${st.level}` : `Ganaste la insignia ${id && badgeDef(id).name}`;
  const n = st?.value?.toLocaleString("es") ?? "";
  const text = !one ? "Elige cuáles se ven en tu card. Las 3 primeras salen al lado de tu nombre en el Feed."
    : id === "flame" ? (stats.invites === 1 ? "Ya se unió 1 persona con tu link." : `Ya se unieron ${n} personas con tu link.`) : id === "eye" ? `Tu perfil llegó a ${n} vistas.` : id === "heart" ? `${n} personas te tienen en favoritos.` : st?.desc ?? "";
  // Subió de nivel: con un toque queda puesto todo lo que ganó.
  const lv = id === "flame" ? st?.level ?? 0 : 0, prize = (lv >= FRAME_FROM && !look?.frame) || (lv >= LIGHT_FROM && !look?.light);
  const activate = () => {
    if (id) {
      onLook({ ...(look ?? { on: [] }), on: off ? [...(look?.on ?? []), id] : look!.on, ...(lv >= FRAME_FROM ? { frame: true } : null), ...(lv >= LIGHT_FROM ? { light: true } : null) });
      shellToast(prize ? "Ya está puesto" : "Ya está en tu card");
    }
    onClose();
  };
  return (
    <div data-mnemo-ui="" data-export-skip="" className="ml won" data-desk={!phone || undefined} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="won__box" role="dialog" aria-modal="true" aria-labelledby="won-title">
        {one ? <BadgeIcon art={one} size={128} glow /> : <div className="won__row">{arts.slice(0, 6).map(a => <BadgeIcon key={a} art={a} size={40} glow />)}</div>}
        <h1 id="won-title">{title}</h1><p>{text}{PRIZE[lv] && <> <b>{PRIZE[lv]}</b></>}</p>
        {one && (off || prize) ? <button ref={btn} type="button" className="ml-btn ml-btn--primary" onClick={activate}>{prize ? "Activar mi premio" : "Activar en mi card"}</button> : <button ref={btn} type="button" className="ml-btn ml-btn--primary" onClick={onSee}>Ver mis insignias</button>}
        {id === "flame" ? <button type="button" className="ml-btn ml-btn--secondary" onClick={async () => { shellToast((await copyText(`https://www.${inviteUrl(handle)}`)) ? "¡Copiado!" : "No se pudo copiar el link"); }}>Copiar mi link</button>
          : <button type="button" className="ml-btn ml-btn--secondary" onClick={onClose}>Ahora no</button>}
      </div>
    </div>
  );
}

/** Mantiene en la card los dibujos de verdad: cuando subo de nivel (o pierdo un plan), cambian solos. */
export function useArtsSync(card: ProfileCardData | undefined, stats: BadgeStats | null, save: (id: string, look: BadgeLook) => void) {
  const saveRef = useRef(save); useEffect(() => { saveRef.current = save; });
  const id = card?.id, look = card?.badges;
  useEffect(() => {
    if (!id || !look || !stats) return;
    const arts = shownBadges(look, stats), fire = fireNow(stats);
    if (arts.join() !== (look.arts ?? []).join() || ((look.light || look.frame) && fire !== (look.fire ?? 0))) saveRef.current(id, { ...look, arts, fire });
  }, [id, look, stats]);
}
/** La ventana sale una vez por insignia, cuando no hay otra abierta. */
export function useWon(on: boolean, busy: boolean) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!on || busy) return;
    const t = window.setTimeout(() => setReady(true), 1500);
    return () => window.clearTimeout(t);
  }, [on, busy]);
  return ready && !busy;
}
