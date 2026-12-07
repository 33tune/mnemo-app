"use client";
/**
 * Retro player (Pro, 2026-11-30): up to 3 songs in one of three skins — "WMP 2003", "iPod" and "Cassette" — drawn with
 * CSS (recolorable, sharp at any size). The audio downloads only when someone presses play; playing pauses the room's
 * own music. Expand / compact button; on computers the owner drags it in the editor (onMove).
 */
import React, { useEffect, useRef, useState } from "react";
import type { ProPlayer } from "@/types";
import { SkinView, SKIN_COLOR, SMALL_SKINS, type PlayerCtl } from "./PlayerSkins";

export const PAUSE_ROOM_MUSIC = "mnemo:pause-room-music";
const fmt = (s: number) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const DEFAULT_COLOR = SKIN_COLOR;

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };

export default function RetroPlayer({ player, owner, onCompact, dragHandle, fixedCompact }: {
  player: ProPlayer;
  /** The room owner's @ (cassette label). */
  owner?: string;
  onCompact?: (c: boolean) => void;
  /** Editor (computer): pointer-down on the frame starts a drag. */
  dragHandle?: (e: React.PointerEvent) => void;
  /** Phones: always the compact bar (tap expands an overlay). */
  fixedCompact?: boolean;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [big, setBig] = useState(false);
  const tracks = player.tracks.filter(x => x.src);
  const track = tracks[Math.min(i, Math.max(0, tracks.length - 1))];
  const color = player.color ?? DEFAULT_COLOR[player.skin];
  const compact = fixedCompact ? !big : !!player.compact;

  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);
  // Another player / the room music stopping us is fine; we stop the room music when we play.
  const ensure = () => {
    if (!audio.current) {
      const a = new Audio();
      a.preload = "none";
      // Visualizador: the analyser needs to read the song (CORS); if the file can't be read that way, play it plainly.
      if (player.skin === "viz") {
        a.crossOrigin = "anonymous";
        a.addEventListener("error", () => { if (a.crossOrigin) { const src = a.src; a.removeAttribute("crossorigin"); a.src = src; a.play().catch(() => {}); } });
      }
      a.addEventListener("timeupdate", () => setT(a.currentTime));
      a.addEventListener("loadedmetadata", () => setDur(a.duration));
      a.addEventListener("pause", () => setPlaying(false));
      a.addEventListener("play", () => setPlaying(true));
      a.addEventListener("ended", () => { setI(k => { const n = k + 1; if (n < tracks.length) { window.setTimeout(() => playAt(n), 0); return n; } return 0; }); });
      audio.current = a;
    }
    return audio.current;
  };
  const playAt = (k: number) => {
    const tr = tracks[k];
    if (!tr) return;
    const a = ensure();
    if (a.src !== tr.src) { a.src = tr.src; setT(0); setDur(0); }
    window.dispatchEvent(new Event(PAUSE_ROOM_MUSIC));
    a.play().catch(() => {});
  };
  const toggle = () => {
    if (!track) return;
    const a = ensure();
    if (playing) a.pause(); else { setI(i); playAt(i); }
  };
  const go = (d: number) => {
    if (!tracks.length) return;
    const n = (i + d + tracks.length) % tracks.length;
    setI(n);
    if (playing) playAt(n); else if (audio.current) { audio.current.src = tracks[n].src; setT(0); setDur(0); }
  };
  const seek = (f: number) => { const a = audio.current; if (a && isFinite(a.duration)) a.currentTime = f * a.duration; };
  const pct = dur ? Math.min(1, t / dur) : 0;
  const title = track?.title || "Sin canciones";
  const toggleSize = () => { if (fixedCompact) setBig(b => !b); else onCompact?.(!compact); };
  const sizeBtn = (
    <button type="button" onPointerDown={e => e.stopPropagation()} onClick={toggleSize} aria-label={compact ? "Agrandar reproductor" : "Achicar reproductor"} title={compact ? "Agrandar" : "Achicar"}
      style={{ width: 22, height: 22, borderRadius: 6, border: "none", display: "grid", placeItems: "center", cursor: "pointer", background: "rgba(255,255,255,.55)", color: "#1c2433", padding: 0, flex: "none" }}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">{compact ? <path d="M4 14v6h6M20 10V4h-6" /> : <path d="M10 4v6H4M14 20v-6h6" />}</svg>
    </button>
  );
  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const common = { onPointerDown: dragHandle, "data-mnemo-ui": "", "data-pro-player": "" } as const;

  const ctl: PlayerCtl = { title, artist: track?.artist, owner, cover: track?.cover, playing, t, dur, pct, i, n: tracks.length, color,
    toggle, go, seek, sizeBtn, common, audio };
  if (SMALL_SKINS.has(player.skin)) return <SkinView skin={player.skin} c={{ ...ctl, sizeBtn: null }} />;

  // ── Compact bar (all skins) ──
  if (compact) {
    return (
      <div {...common} style={{ display: "flex", alignItems: "center", gap: 9, width: 240, height: 54, padding: "0 10px", borderRadius: 16, cursor: dragHandle ? "grab" : undefined,
        background: `linear-gradient(180deg, ${shade(color, 0.6)} 0%, ${shade(color, 0.25)} 40%, ${color} 55%, ${shade(color, 0.2)} 100%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px ${shade(color, -0.45)}, 0 8px 18px rgba(0,0,0,.4)` }}>
        <Orb big onClick={toggle} onPointerDown={stop} label={playing ? "Pausar" : "Reproducir"}>{playing ? "❚❚" : "▶"}</Orb>
        <div style={{ flex: 1, minWidth: 0, height: 34, borderRadius: 7, background: "linear-gradient(#07121f,#0d2238)", boxShadow: "inset 0 2px 4px #000", padding: "5px 8px", overflow: "hidden" }}>
          <Marquee text={`♪ ${title}`} />
          <div style={{ font: "9px Tahoma, sans-serif", color: "#6fb6d6" }}>{tracks.length ? `${i + 1} de ${tracks.length} · ${fmt(t)}` : "—"}</div>
        </div>
        <Orb onClick={() => go(1)} onPointerDown={stop} label="Siguiente">⏭</Orb>
        {sizeBtn}
      </div>
    );
  }

  if (player.skin !== "wmp" && player.skin !== "ipod" && player.skin !== "cassette") return <SkinView skin={player.skin} c={ctl} />;

  if (player.skin === "ipod") {
    const dark = !light(color);
    return (
      <div {...common} style={{ width: 200, padding: 16, borderRadius: 26, cursor: dragHandle ? "grab" : undefined,
        background: `linear-gradient(160deg, ${shade(color, 0.5)}, ${color} 45%, ${shade(color, -0.12)})`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.6), 0 0 0 1px ${shade(color, -0.3)}, 0 16px 34px rgba(0,0,0,.45)` }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>{sizeBtn}</div>
        <div style={{ height: 126, borderRadius: 7, background: "linear-gradient(180deg,#f4f6f8,#dde2e7)", boxShadow: "inset 0 0 0 2px #2e3136, inset 0 2px 6px rgba(0,0,0,.25)", padding: "0 8px 6px", font: "10px 'Lucida Grande', Tahoma, sans-serif", color: "#1d2025", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, margin: "0 -8px 6px", padding: "3px 8px", background: "linear-gradient(#fff,#d6dbe1)", borderBottom: "1px solid #9aa2ab" }}><span>{playing ? "Sonando" : "Pausa"}</span><span>▮▮▮</span></div>
          <Marquee text={title} dark bold />
          <div style={{ color: "#555" }}>{owner ? `@${owner}` : ""}</div>
          <div style={{ color: "#777" }}>{tracks.length ? `${i + 1} de ${tracks.length}` : ""}</div>
          <Bar pct={pct} onSeek={seek} ipod />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3, fontSize: 9, color: "#555" }}><span>{fmt(t)}</span><span>-{fmt(Math.max(0, dur - t))}</span></div>
        </div>
        <div onPointerDown={stop} style={{ width: 150, height: 150, borderRadius: "50%", margin: "16px auto 0", position: "relative",
          background: dark ? "linear-gradient(180deg,#2a2b2f,#18191b)" : "linear-gradient(180deg,#fafbfc,#e4e7eb)", boxShadow: dark ? "0 0 0 1px #000" : "inset 0 1px 2px rgba(0,0,0,.18), 0 0 0 1px #c3c7cd" }}>
          {[["MENU", { top: 10, left: "50%", transform: "translateX(-50%)" }, () => {}], ["⏮", { left: 12, top: "50%", transform: "translateY(-50%)" }, () => go(-1)], ["⏭", { right: 12, top: "50%", transform: "translateY(-50%)" }, () => go(1)], [playing ? "❚❚" : "▶❚❚", { bottom: 10, left: "50%", transform: "translateX(-50%)" }, toggle]].map(([l, pos, fn], k) => (
            <button key={k} type="button" onClick={fn as () => void} aria-label={k === 1 ? "Anterior" : k === 2 ? "Siguiente" : k === 3 ? "Play / pausa" : "Menú"}
              style={{ position: "absolute", ...(pos as React.CSSProperties), border: "none", background: "none", cursor: "pointer", font: "bold 10px 'Lucida Grande', Tahoma", color: dark ? "#8a8f96" : "#9aa0a8", padding: 4 }}>{l as string}</button>
          ))}
          <button type="button" onClick={toggle} aria-label="Play / pausa" style={{ position: "absolute", inset: 50, borderRadius: "50%", border: "none", cursor: "pointer",
            background: dark ? "linear-gradient(180deg,#26272a,#121214)" : "linear-gradient(180deg,#eef0f3,#d3d7dd)", boxShadow: dark ? "0 0 0 1px #000" : "0 0 0 1px #b8bdc4, inset 0 1px 0 #fff" }} />
        </div>
      </div>
    );
  }

  if (player.skin === "cassette") {
    return (
      <div {...common} style={{ width: 300, padding: 14, borderRadius: 14, position: "relative", cursor: dragHandle ? "grab" : undefined,
        background: `linear-gradient(180deg, ${shade(color, 0.25)}, ${color})`, boxShadow: "inset 0 2px 0 rgba(255,255,255,.45), inset 0 -3px 0 rgba(0,0,0,.2), 0 14px 30px rgba(0,0,0,.45)" }}>
        <div style={{ position: "absolute", top: 8, right: 8 }}>{sizeBtn}</div>
        <div style={{ background: "#fff7e8", borderRadius: 6, padding: "8px 10px 10px", boxShadow: "inset 0 0 0 1px rgba(0,0,0,.12)", marginRight: 26 }}>
          <div style={{ font: "bold 13px 'Courier New', monospace", color: "#2b2b2b", borderBottom: `1.5px solid ${color}`, paddingBottom: 3, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>SIDE A{owner ? ` · mix de ${owner}` : ""}</div>
          <div style={{ font: "11px 'Courier New', monospace", color: "#666", marginTop: 3, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{tracks.length ? `${i + 1}/${tracks.length} ▸ ${title}` : title}</div>
        </div>
        <div style={{ margin: "10px auto 0", width: 200, height: 52, borderRadius: 26, background: "linear-gradient(#2c2430,#100c12)", boxShadow: "inset 0 2px 5px #000", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 14px" }}>
          <Reel spin={playing} /><span style={{ flex: 1, height: 30, margin: "0 6px", background: "linear-gradient(#5a4a3c,#3a2e26)", borderRadius: 3 }} /><Reel spin={playing} />
        </div>
        <div onPointerDown={stop} style={{ display: "flex", gap: 6, marginTop: 12 }}>
          {[["⏮", () => go(-1), false, "Anterior"], ["▶", () => { if (!playing) toggle(); }, playing, "Reproducir"], ["❚❚", () => { if (playing) toggle(); }, !playing && t > 0, "Pausar"], ["⏭", () => go(1), false, "Siguiente"]].map(([l, fn, down, label], k) => (
            <button key={k} type="button" onClick={fn as () => void} aria-label={label as string} style={{ flex: 1, height: 30, borderRadius: 5, border: "none", cursor: "pointer", font: "bold 12px Tahoma", color: "#3a3a3a",
              background: down ? "linear-gradient(#e4ffb0,#b8e83a)" : "linear-gradient(#f4f4f4,#c9c9c9)",
              boxShadow: down ? "inset 0 1px 0 #fff, 0 1px 0 #8a8a8a" : "inset 0 1px 0 #fff, 0 3px 0 #8a8a8a, 0 4px 4px rgba(0,0,0,.3)", transform: down ? "translateY(2px)" : undefined }}>{l as string}</button>
          ))}
        </div>
      </div>
    );
  }

  // WMP 2003
  return (
    <div {...common} style={{ width: 290, padding: "12px 14px", borderRadius: "26px 26px 40px 14px", cursor: dragHandle ? "grab" : undefined,
      background: `linear-gradient(180deg, ${shade(color, 0.75)} 0%, ${shade(color, 0.4)} 38%, ${color} 52%, ${shade(color, 0.25)} 100%)`,
      boxShadow: `inset 0 1px 0 #fff, inset 0 -2px 6px rgba(40,70,130,.35), 0 0 0 1px ${shade(color, -0.4)}, 0 14px 30px rgba(0,0,0,.45)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, font: "bold 11px Tahoma, sans-serif", color: shade(color, -0.65), textShadow: "0 1px 0 rgba(255,255,255,.8)", margin: "0 4px 8px" }}>
        <i style={{ width: 14, height: 14, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%,#fff,#5fa8ff 45%,#0b4fb3)", boxShadow: "0 0 0 1px #0a3a86" }} />
        myLand Media Player<span style={{ marginLeft: "auto" }}>{sizeBtn}</span>
      </div>
      <div style={{ height: 88, borderRadius: 10, background: "linear-gradient(180deg,#07121f,#0d2238)", boxShadow: "inset 0 2px 6px #000", padding: "9px 11px", position: "relative", overflow: "hidden" }}>
        <Marquee text={`♪ ${title}`} />
        <div style={{ font: "11px Tahoma, sans-serif", color: "#6fb6d6", marginTop: 2 }}>{owner ? `${owner} · ` : ""}{tracks.length ? `pista ${i + 1} de ${tracks.length}` : ""}</div>
        <div style={{ position: "absolute", right: 11, top: 9, font: "bold 11px 'Courier New', monospace", color: "#9fe6ff" }}>{fmt(t)}</div>
        <Eq on={playing} />
      </div>
      <Bar pct={pct} onSeek={seek} />
      <div onPointerDown={stop} style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px" }}>
        <Orb onClick={() => go(-1)} label="Anterior">⏮</Orb>
        <Orb big onClick={toggle} label={playing ? "Pausar" : "Reproducir"}>{playing ? "❚❚" : "▶"}</Orb>
        <Orb onClick={() => go(1)} label="Siguiente">⏭</Orb>
      </div>
      <div onPointerDown={stop} style={{ margin: "10px 4px 0", font: "11px Tahoma, sans-serif", color: shade(color, -0.65), display: "grid", gap: 3 }}>
        {tracks.map((tr, k) => (
          <button key={tr.src} type="button" onClick={() => { setI(k); playAt(k); }} style={{ textAlign: "left", border: "none", cursor: "pointer", padding: "3px 7px", borderRadius: 5, font: "inherit",
            background: k === i ? "linear-gradient(#3d8cff,#1765d8)" : "transparent", color: k === i ? "#fff" : "inherit" }}>{k + 1} · {tr.title}</button>
        ))}
      </div>
    </div>
  );
}

function Orb({ children, big, onClick, label, onPointerDown }: { children: React.ReactNode; big?: boolean; onClick: () => void; label: string; onPointerDown?: (e: React.PointerEvent) => void }) {
  const s = big ? 40 : 28;
  return (
    <button type="button" onClick={onClick} onPointerDown={onPointerDown} aria-label={label}
      style={{ width: s, height: s, flex: "none", borderRadius: "50%", border: "none", cursor: "pointer", display: "grid", placeItems: "center", padding: 0, fontSize: big ? 15 : 11,
        color: big ? "#fff" : "#0e3576",
        background: big ? "radial-gradient(circle at 40% 25%,#d7f2ff 0,#56b2ff 35%,#0a5ad6 75%,#06409e)" : "radial-gradient(circle at 40% 28%,#fff 0,#e4ecf8 30%,#9db4da 70%,#7b97c6)",
        boxShadow: big ? "inset 0 -3px 6px rgba(0,20,80,.5), 0 0 0 1px #06357f, 0 0 12px rgba(70,170,255,.5)" : "inset 0 -2px 4px rgba(30,60,120,.35), 0 0 0 1px #4d6a9c, 0 2px 4px rgba(0,0,0,.3)" }}>{children}</button>
  );
}
function Bar({ pct, onSeek, ipod }: { pct: number; onSeek: (f: number) => void; ipod?: boolean }) {
  return (
    <div onPointerDown={e => { e.stopPropagation(); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); onSeek((e.clientX - r.left) / r.width); }}
      role="slider" aria-label="Tiempo" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}
      style={{ height: ipod ? 7 : 8, borderRadius: 9, margin: ipod ? "12px 0 0" : "10px 4px 9px", position: "relative", cursor: "pointer",
        background: ipod ? "linear-gradient(#cfd5dc,#f6f8fa)" : "linear-gradient(#5d79a8,#a8bddd)", boxShadow: ipod ? "inset 0 0 0 1px #8b939c" : "inset 0 1px 2px rgba(0,0,0,.5)" }}>
      <b style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct * 100}%`, borderRadius: 9, background: ipod ? "linear-gradient(#9fd0ff,#2b7fe0)" : "linear-gradient(#bfe8ff,#2b8cff 60%,#0a5ad6)" }} />
    </div>
  );
}
function Marquee({ text, dark, bold }: { text: string; dark?: boolean; bold?: boolean }) {
  return (
    <div style={{ overflow: "hidden", whiteSpace: "nowrap", font: `${bold || !dark ? "bold" : "normal"} ${dark ? 11 : 12}px Tahoma, sans-serif`, color: dark ? "#1d2025" : "#9fe6ff", textShadow: dark ? undefined : "0 0 6px #2fb4ff" }}>
      <span style={{ display: "inline-block", paddingRight: 30, animation: text.length > 22 ? "rp-marquee 9s linear infinite" : undefined }}>{text}</span>
      <style>{`@keyframes rp-marquee{0%,15%{transform:translateX(0)}100%{transform:translateX(-100%)}}@media (prefers-reduced-motion: reduce){[data-pro-player] *{animation:none!important}}`}</style>
    </div>
  );
}
function Eq({ on }: { on: boolean }) {
  const h = [40, 75, 55, 90, 65, 35, 80, 50, 70, 30, 60, 85, 45, 65];
  return (
    <div aria-hidden style={{ position: "absolute", left: 11, right: 11, bottom: 9, height: 30, display: "flex", alignItems: "flex-end", gap: 3 }}>
      {h.map((v, k) => <span key={k} style={{ flex: 1, height: `${v}%`, borderRadius: "2px 2px 0 0", background: "linear-gradient(0deg,#1d7bff,#55e3ff 70%,#d4fbff)", transformOrigin: "bottom",
        transform: on ? undefined : "scaleY(.25)", animation: on ? `rp-eq ${0.5 + (k % 5) * 0.13}s ease-in-out ${k * 0.05}s infinite alternate` : undefined }} />)}
      <style>{`@keyframes rp-eq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}`}</style>
    </div>
  );
}
function Reel({ spin }: { spin: boolean }) {
  return <span style={{ width: 38, height: 38, borderRadius: "50%", flex: "none", position: "relative", background: "repeating-conic-gradient(#fff 0 20deg,#ddd 20deg 60deg)", boxShadow: "0 0 0 6px #5a4a3c, 0 0 0 7px #000",
    animation: spin ? "rp-reel 2s linear infinite" : undefined }}><style>{`@keyframes rp-reel{to{transform:rotate(1turn)}}`}</style></span>;
}
