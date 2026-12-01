"use client";
/**
 * Widgets (2026-12-01, pedido del usuario): the things that live in the room — the music player (WMP / iPod / Cassette)
 * and the room pets — out of Estudio Pro, in their own menu next to Explorar · Feed. Everyone can open it and see them;
 * only Pro / Founder can turn them on.
 */
import React, { useEffect, useRef, useState } from "react";
import { useDragWindow } from "@/lib/useDragWindow";
import { useMyPro, saveMyProPrefs, limitsOf, roomPetsOf, type ProPrefs } from "@/lib/pro";
import type { ProPlayer } from "@/types";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import GfThemeButton, { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PlayerSection } from "./ProPanel";
import { Tile } from "./Maker";

export const WIDGETS_PANEL_ID = "mnemo-widgets";
export const WIDGETS_DOCK_W = 440;
const font = "var(--gf-font)";

function Locked({ children, locked }: { children: React.ReactNode; locked: boolean }) {
  if (!locked) return <>{children}</>;
  return (
    <div style={{ position: "relative" }}>
      <div aria-hidden style={{ opacity: .45, pointerEvents: "none", filter: "grayscale(.4)" }}>{children}</div>
      <a href="/pro" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textDecoration: "none" }} aria-label="Hazte Pro para activarlo">
        <span className="gf-btn gf-btn--lima" style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 38, padding: "0 16px", borderRadius: 999, boxShadow: "0 6px 18px rgba(0,0,0,.25)" }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Hazte Pro para activarlo
        </span>
      </a>
    </div>
  );
}

export default function WidgetsPanel({ mode, top, right, bottom, onClose, player, onPlayer, onUploadSong }: {
  mode: "dock" | "screen"; top?: number; right?: number; bottom?: number; onClose?: () => void;
  player?: ProPlayer; onPlayer?: (next: ProPlayer | undefined) => void; onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
}) {
  const pro = useMyPro();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  const timer = useRef<number | null>(null);
  useEffect(() => { if (pro) setPrefs(pro.prefs); }, [pro]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const change = (next: ProPrefs) => {
    setPrefs(next); setSaved("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { setSaved((await saveMyProPrefs(next)) ? "done" : "error"); }, 500);
  };
  const dock = mode === "dock";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top: top ?? 14, right: right ?? 14, bottom: bottom ?? 14, width: `min(${WIDGETS_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom: bottom ?? 0, zIndex: 2147481050 };
  if (pro === undefined) return null;
  const locked = !pro;
  const lim = limitsOf(pro?.tier ?? "pro");
  const pets = roomPetsOf(prefs);
  const pl: ProPlayer = player ?? { on: false, skin: "wmp", tracks: [] };

  const Head = ({ title, on, note }: { title: string; on?: boolean; note: string }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3 style={{ margin: 0, font: `700 16px ${font}`, color: "var(--gf-ink)" }}>{title}</h3>
        <small style={{ font: `500 12.5px ${font}`, color: "var(--gf-ink3)" }}>{note}</small>
      </div>
      {on !== undefined && <span className="gf-chip" aria-pressed={on} style={{ height: 24, fontSize: 11.5, pointerEvents: "none" }}>{on ? "Activado" : "Apagado"}</span>}
    </div>
  );

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Widgets" className="gf-win"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
        <h2 className="gf-title">Widgets</h2>
        <span style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }} aria-live="polite">{saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : ""}</span>
        <GfThemeButton />
        {onClose && <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar Widgets" title="Cerrar"><CloseGlyph /></button>}
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: `14px ${dock ? 16 : 12}px 28px`, overscrollBehavior: "contain", display: "grid", gap: 14, alignContent: "start" }}>
        {locked && (
          <div className="gf-group" style={{ padding: 14 }}>
            <b style={{ display: "block", font: `700 15px ${font}`, color: "var(--gf-ink)" }}>Los widgets son de myLand Pro</b>
            <p style={{ margin: "4px 0 0", font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink2)" }}>Mira cómo quedan. Para ponerlos en tu sala, hazte Pro.</p>
          </div>
        )}
        <div className="gf-group" style={{ padding: 14 }}>
          <Head title="Reproductor de música" on={locked ? undefined : pl.on} note="WMP, iPod o Cassette en tu sala, con tus canciones" />
          <Locked locked={locked}>
            {onPlayer ? (
              <PlayerSection player={pl} onPlayer={onPlayer} onUploadSong={onUploadSong} maxSongs={lim.songs} songMb={lim.songMb} />
            ) : <p style={{ margin: 0, font: `500 13px ${font}`, color: "var(--gf-ink2)" }}>Ábrelo desde el editor de tu sala para cambiarlo.</p>}
          </Locked>
        </div>
        <div className="gf-group" style={{ padding: 14 }}>
          <Head title="Mascotas en tu sala" note={`Hasta ${MAX_ROOM_PETS}. Caminan por tu sala y van a donde tocas.`} />
          <Locked locked={locked}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {PETS.map(pet => {
                const on = pets.includes(pet.id);
                const full = !on && pets.length >= MAX_ROOM_PETS;
                return (
                  <Tile key={pet.id} on={on} label={pet.label}
                    onClick={() => { if (full || locked) return; change({ ...prefs, roomPet: undefined, roomPets: on ? pets.filter(k => k !== pet.id) : [...pets, pet.id] }); }}>
                    <span aria-hidden style={{ width: 32, height: 32, display: "block", opacity: full ? 0.35 : 1, imageRendering: "pixelated",
                      background: `url(${pet.sheet}) 0 ${-pet.anims.idle.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
                  </Tile>
                );
              })}
            </div>
          </Locked>
        </div>
        <p style={{ margin: "0 4px", font: `500 12px/1.45 ${font}`, color: "var(--gf-ink3)" }}>Las mascotas de tus posts siguen en Estudio Pro › Mascota.</p>
      </div>
    </section>
  );
}

/** The pill next to Explorar · Feed (computer) / a round button on a phone. */
export function WidgetsButton({ open, onToggle, compact }: { open: boolean; onToggle: () => void; compact?: boolean }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" className="gf-glass"
      style={{ display: "flex", alignItems: "center", gap: 8, height: compact ? 44 : 50, padding: compact ? "0 14px" : "0 18px", borderRadius: 999, border: "none", cursor: "pointer",
        font: `600 15px ${font}`, color: "var(--gf-ink)", boxShadow: open ? "0 0 0 2px #c6f432, 0 8px 22px rgba(0,0,0,.25)" : undefined }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>
      Widgets
    </button>
  );
}
