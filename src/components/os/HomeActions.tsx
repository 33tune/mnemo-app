"use client";
/**
 * MyLand OS — Inicio en el celular (Etapa 2): tu sala tal cual la ven los demás y, abajo, tres acciones en vidrio:
 * Copiar link · Compartir (hoja: link / historia / perfil público) · Nota (escribir en tu muro).
 * La campana de Avisos pasó a la barra de Social y al número del Dock (Vos › Avisos tiene la lista).
 */
import React, { useState } from "react";
import { MlSheet } from "@/ui/os";
import { SHELL_ICON, copyText, profileUrl, type ShellIcon } from "./shellLogic";
import { shellToast } from "./ShellToast";

export async function copyMyLink(handle: string) {
  const ok = await copyText(profileUrl(handle));
  shellToast(ok ? "¡Copiado!" : "No se pudo copiar el link");
}

export function HomeActions({ handle, bottom, onShareStory, onNote, live, onBadges, onInvite }: {
  handle: string;
  /** Prototipo Etapa 5: arriba a la derecha «En vivo» (publicada) o «Sin publicar». undefined = no se muestra. */
  live?: boolean;
  /** Lo que ocupa el Dock abajo. */
  bottom: number;
  onShareStory?: () => void;
  onNote: () => void;
  /** Insignias e Invitar (2026-12-28): ocupan el lugar de «Copiar link», que ya está arriba y en Compartir. */
  onBadges?: () => void;
  onInvite?: () => void;
}) {
  const [share, setShare] = useState(false);
  const h = handle.replace(/^@/, "");
  const Act = ({ icon, label, run }: { icon: ShellIcon; label: string; run: () => void }) => (
    <button type="button" className="ml-homeacts__btn" data-act={icon} onClick={run}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON[icon]} /></svg>
      {label}
    </button>
  );
  return (
    <>
      {/* Prototipo Etapa 5: arriba, tu link (tocar = copiarlo) y si tu sala está en vivo. */}
      <div data-mnemo-ui="" data-export-skip="" className="ml ml-hometop">
        <button type="button" className="ml-hometop__link" onClick={() => { void copyMyLink(h); }} aria-label={`Copiar mi link: myland.lol/${h}`}>
          <img src="/logo.webp" alt="" width={18} height={18} />
          <span data-no-i18n="">myland.lol/{h}</span>
        </button>
        {live !== undefined && (
          <span className="ml-hometop__live" data-live={live || undefined}><i aria-hidden />{live ? "En vivo" : "Sin publicar"}</span>
        )}
      </div>
      <div data-mnemo-ui="" data-export-skip="" className="ml ml-homeacts" data-four={onBadges ? "" : undefined} style={{ bottom: `calc(${bottom + 12}px + env(safe-area-inset-bottom, 0px))` }}>
        {onBadges && Act({ icon: "badge", label: "Insignias", run: onBadges })}
        {onInvite ? Act({ icon: "invite", label: "Invitar", run: onInvite }) : Act({ icon: "copy", label: "Copiar link", run: () => { void copyMyLink(h); } })}
        {Act({ icon: "share", label: "Compartir", run: () => setShare(true) })}
        {Act({ icon: "note", label: "Nota", run: onNote })}
      </div>
      <MlSheet open={share} onClose={() => setShare(false)} title="Compartir" doneLabel="Cerrar" detents={[0.55]} initialDetent={0} modal>
        <div className="ml-sharelist">
          <ShareRow icon="copy" label="Copiar link" sub={`myland.lol/${h}`} run={() => { setShare(false); void copyMyLink(h); }} />
          {onShareStory && <ShareRow icon="share" label="Compartir como historia" sub="Imagen vertical de tu card, lista para Instagram o TikTok" run={() => { setShare(false); onShareStory(); }} />}
          <ShareRow icon="eye" label="Ver mi perfil público" sub="Tu sala como la ven los demás" href={`/${h}`} />
        </div>
      </MlSheet>
    </>
  );
}

function ShareRow({ icon, label, sub, run, href }: { icon: ShellIcon; label: string; sub: string; run?: () => void; href?: string }) {
  const inner = (
    <>
      <span className="ml-vos__icon ml-vos__icon--lg" data-tile={icon} aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d={SHELL_ICON[icon]} /></svg>
      </span>
      <span className="ml-sharelist__text"><span className="ml-sharelist__label">{label}</span><span className="ml-sharelist__sub">{sub}</span></span>
    </>
  );
  return href
    ? <a className="ml-sharelist__row" href={href}>{inner}</a>
    : <button type="button" className="ml-sharelist__row" onClick={run}>{inner}</button>;
}
