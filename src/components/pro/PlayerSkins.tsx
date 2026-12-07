"use client";
/**
 * v6 (4h/5g): the new player skins — MiniDisc, Aero, «Escuchando», Alien, Clásico 98, Cromo Y2K, Neón, Visualizador and
 * Mini barra. Each one is a drawing over the same controls (RetroPlayer keeps the audio); all CSS, no images.
 * Only `transform` / `opacity` animate, and nothing moves with «reducir movimiento».
 */
import React, { useEffect, useRef, useState } from "react";
import type { ProPlayer } from "@/types";

export type SkinId = ProPlayer["skin"];
export const PLAYER_SKINS: { id: SkinId; label: string; isNew?: boolean }[] = [
  { id: "wmp", label: "WMP 2003" }, { id: "ipod", label: "iPod" }, { id: "cassette", label: "Cassette" },
  { id: "minidisc", label: "MiniDisc", isNew: true }, { id: "aero", label: "Aero", isNew: true }, { id: "status", label: "Escuchando", isNew: true },
  { id: "alien", label: "Alien", isNew: true }, { id: "classic", label: "Clásico 98", isNew: true }, { id: "chrome", label: "Cromo Y2K", isNew: true },
  { id: "neon", label: "Neón", isNew: true }, { id: "viz", label: "Visualizador", isNew: true }, { id: "mini", label: "Mini barra", isNew: true },
];
export const SKIN_COLOR: Record<SkinId, string> = {
  wmp: "#8da6cf", ipod: "#f2f3f5", cassette: "#e0418c", minidisc: "#8a63e8", aero: "#3fa9ef", status: "#2f7fd6",
  alien: "#3fb8a6", classic: "#3a3d45", chrome: "#c9d0da", neon: "#ff2d8a", viz: "#5fe1ff", mini: "#2f6fe0",
};
/** Skins that are already small: no expand / compact. */
export const SMALL_SKINS = new Set<SkinId>(["status", "mini"]);

export interface PlayerCtl {
  title: string; artist?: string; owner?: string; cover?: string;
  playing: boolean; t: number; dur: number; pct: number; i: number; n: number;
  color: string;
  toggle: () => void; go: (d: number) => void; seek: (f: number) => void;
  sizeBtn: React.ReactNode;
  common: Record<string, unknown>;
  audio: React.MutableRefObject<HTMLAudioElement | null>;
}

const fmt = (s: number) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const stop = (e: React.PointerEvent) => e.stopPropagation();
const PLAY = <svg width="40%" height="40%" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>;
const PAUSE = <svg width="38%" height="38%" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" /></svg>;
const PREV = <svg width="45%" height="45%" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M11 6v12L2 12zM21 6v12l-9-6z" /></svg>;
const NEXT = <svg width="45%" height="45%" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M13 6v12l9-6zM3 6v12l9-6z" /></svg>;

function Btn({ onClick, label, style, children }: { onClick: () => void; label: string; style: React.CSSProperties; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} onPointerDown={stop} aria-label={label} style={{ border: "none", cursor: "pointer", padding: 0, display: "grid", placeItems: "center", flex: "none", ...style }}>{children}</button>;
}
function Scroll({ text, style }: { text: string; style?: React.CSSProperties }) {
  return (
    <div style={{ overflow: "hidden", whiteSpace: "nowrap", ...style }}>
      <span className="rp-scroll" style={{ display: "inline-block", paddingRight: 30, animation: text.length > 24 ? "rp-marquee 10s linear infinite" : undefined }}>{text}</span>
    </div>
  );
}
function Bars({ on, n = 12, color, h = 22 }: { on: boolean; n?: number; color: string; h?: number }) {
  return (
    <div aria-hidden style={{ display: "flex", alignItems: "flex-end", gap: 2, height: h }}>
      {Array.from({ length: n }, (_, k) => <span key={k} className="rp-bar" style={{ flex: 1, height: `${35 + ((k * 37) % 60)}%`, background: color, transformOrigin: "bottom",
        transform: on ? undefined : "scaleY(.25)", animation: on ? `rp-eq ${0.45 + (k % 5) * 0.12}s ease-in-out ${k * 0.04}s infinite alternate` : undefined }} />)}
    </div>
  );
}
const KEYFRAMES = `@keyframes rp-marquee{0%,15%{transform:translateX(0)}100%{transform:translateX(-100%)}}@keyframes rp-eq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}@keyframes rp-spin{to{transform:rotate(1turn)}}@keyframes rp-float{from{transform:translateY(0)}to{transform:translateY(-6px)}}@media (prefers-reduced-motion: reduce){[data-pro-player] *{animation:none!important}}`;

export function SkinView({ skin, c }: { skin: SkinId; c: PlayerCtl }) {
  const body = (() => {
    switch (skin) {
      case "minidisc": return <MiniDisc c={c} />;
      case "aero": return <Aero c={c} />;
      case "status": return <Status c={c} />;
      case "alien": return <Alien c={c} />;
      case "classic": return <Classic c={c} />;
      case "chrome": return <Chrome c={c} />;
      case "neon": return <Neon c={c} />;
      case "viz": return <Viz c={c} />;
      case "mini": return <Mini c={c} />;
      default: return null;
    }
  })();
  return <>{body}<style>{KEYFRAMES}</style></>;
}

function MiniDisc({ c }: { c: PlayerCtl }) {
  return (
    <div {...c.common} style={{ width: 190, padding: "0 16px 14px", borderRadius: 10, position: "relative", background: `linear-gradient(160deg, color-mix(in srgb, ${c.color} 70%, #fff), ${c.color})`,
      boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 14px 30px rgba(0,0,0,.45)", opacity: 0.97 }}>
      <div style={{ position: "absolute", top: 6, right: 6 }}>{c.sizeBtn}</div>
      <div style={{ height: 74, margin: "0 6px", borderRadius: "0 0 6px 6px", background: "linear-gradient(90deg,#9aa0a8,#eef1f4 35%,#b9bec6 60%,#e8ebef)", display: "grid", placeItems: "center", boxShadow: "0 2px 4px rgba(0,0,0,.3)" }}>
        <span style={{ width: 90, height: 14, borderRadius: 7, background: "#26262b" }} />
      </div>
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 52, height: 52, borderRadius: 26, margin: "14px auto", color: "#fff",
        background: "rgba(255,255,255,.22)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.5)" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <div style={{ background: "#fff", borderRadius: 3, padding: "6px 8px", font: "700 11px Tahoma, sans-serif", color: "#222" }}>
        <Scroll text={`MD ${String(c.i + 1).padStart(2, "0")} · ${c.title}`} />
      </div>
    </div>
  );
}

function Aero({ c }: { c: PlayerCtl }) {
  return (
    <div {...c.common} style={{ width: 290, padding: 16, borderRadius: 18, position: "relative", overflow: "hidden", display: "flex", gap: 14, alignItems: "center",
      background: `linear-gradient(180deg, #e8f7ff 0%, #a8dcff 45%, ${c.color} 100%)`, boxShadow: "inset 0 1px 0 #fff, 0 0 0 1px rgba(30,110,190,.4), 0 14px 30px rgba(0,0,0,.4)" }}>
      {[[230, 18, 14], [250, 60, 8], [200, 70, 10]].map(([x, y, s], k) => <i key={k} aria-hidden style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: "50%",
        background: "radial-gradient(circle at 35% 30%, #fff, rgba(255,255,255,.2) 60%)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.7)", animation: `rp-float ${2 + k}s ease-in-out infinite alternate` }} />)}
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 64, height: 64, borderRadius: 32, color: "#fff",
        background: "radial-gradient(circle at 40% 25%, #d9ffc4 0, #5fd04a 40%, #1f8a1a 80%)", boxShadow: "inset 0 -4px 8px rgba(0,60,0,.4), 0 0 0 2px rgba(255,255,255,.8), 0 4px 10px rgba(0,0,0,.25)" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <div style={{ flex: 1, minWidth: 0, color: "#fff", textShadow: "0 1px 2px rgba(0,60,120,.5)" }}>
        <Scroll text={c.title} style={{ font: "700 17px 'Segoe UI', Tahoma, sans-serif" }} />
        <div style={{ font: "500 12.5px 'Segoe UI', Tahoma, sans-serif", opacity: .9 }}>{c.artist ?? (c.owner ? `@${c.owner}` : "")}</div>
        <Track c={c} bg="rgba(255,255,255,.35)" fill="#fff" />
      </div>
      <div style={{ position: "absolute", top: 6, right: 6 }}>{c.sizeBtn}</div>
    </div>
  );
}

function Track({ c, bg, fill, h = 5 }: { c: PlayerCtl; bg: string; fill: string; h?: number }) {
  return (
    <div role="slider" aria-label="Tiempo" aria-valuenow={Math.round(c.pct * 100)} aria-valuemin={0} aria-valuemax={100}
      onPointerDown={e => { e.stopPropagation(); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); c.seek((e.clientX - r.left) / r.width); }}
      style={{ height: h, borderRadius: h, background: bg, marginTop: 8, cursor: "pointer", overflow: "hidden" }}>
      <b style={{ display: "block", height: "100%", width: "100%", background: fill, transform: `scaleX(${c.pct})`, transformOrigin: "left" }} />
    </div>
  );
}

/** «Escuchando»: like a Messenger status — tiny. */
function Status({ c }: { c: PlayerCtl }) {
  return (
    <div {...c.common} style={{ width: 290, display: "flex", alignItems: "center", gap: 10, padding: "8px 12px 8px 8px", borderRadius: 6,
      background: "linear-gradient(#ffffff,#eef3fb)", boxShadow: "0 0 0 1px #9fb4d6, 0 8px 20px rgba(0,0,0,.3)", font: "12px Tahoma, 'Segoe UI', sans-serif" }}>
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 40, height: 40, borderRadius: 7, color: "#fff",
        background: "linear-gradient(#8fe07a,#2f9e2a)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 0 1px #2a7d26" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 700, color: "#1d1d1d", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">
          {c.owner ?? "myLand"} <span style={{ fontWeight: 400, color: "#2f9e2a" }}>(Conectada)</span>
        </div>
        <Scroll text={`♫ Escuchando: ${c.title}`} style={{ color: c.color }} />
      </div>
    </div>
  );
}

function Alien({ c }: { c: PlayerCtl }) {
  return (
    <div {...c.common} style={{ width: 300, height: 170, position: "relative", borderRadius: "50% 50% 48% 52% / 58% 55% 45% 42%",
      background: `radial-gradient(circle at 35% 25%, color-mix(in srgb, ${c.color} 40%, #fff), ${c.color} 45%, color-mix(in srgb, ${c.color} 60%, #000) 100%)`,
      boxShadow: "inset 0 4px 10px rgba(255,255,255,.45), inset 0 -8px 16px rgba(0,0,0,.35), 0 16px 34px rgba(0,0,0,.45)" }}>
      <div style={{ position: "absolute", left: 32, top: 34, width: 150, height: 66, borderRadius: 30, background: "#05211d", boxShadow: "inset 0 3px 8px #000", padding: "10px 16px", overflow: "hidden" }}>
        <Scroll text={c.title} style={{ font: "11px 'Courier New', monospace", color: "#8affd9" }} />
        <div style={{ marginTop: 6 }}><Bars on={c.playing} color="#58ffd0" n={10} h={24} /></div>
      </div>
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ position: "absolute", right: 28, top: 30, width: 72, height: 72, borderRadius: 36, color: "#fff",
        background: "radial-gradient(circle at 40% 30%, #ffe2a0, #f59a12 50%, #a85a00)", boxShadow: "0 0 0 4px #16312c, inset 0 -5px 10px rgba(0,0,0,.3)" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <div style={{ position: "absolute", left: 50, top: 114, display: "flex", gap: 8 }}>
        {[[PREV, () => c.go(-1), "Anterior"], [<span key="s" style={{ width: 8, height: 8, background: "currentColor", display: "block" }} />, c.toggle, "Pausar"], [NEXT, () => c.go(1), "Siguiente"]].map(([g, fn, l], k) => (
          <Btn key={k} onClick={fn as () => void} label={l as string} style={{ width: 34, height: 20, borderRadius: 10, color: "#16312c", background: "linear-gradient(#e8fff9,#a8e5d6)" }}>{g as React.ReactNode}</Btn>
        ))}
      </div>
      <div style={{ position: "absolute", right: 24, bottom: 18 }}>{c.sizeBtn}</div>
    </div>
  );
}

function Classic({ c }: { c: PlayerCtl }) {
  const bevel: React.CSSProperties = { borderRadius: 1, background: "linear-gradient(#5a5e68,#2c2f36)", boxShadow: "inset 1px 1px 0 #8a8f99, inset -1px -1px 0 #111", color: "#d8dce4", width: 22, height: 16 };
  return (
    <div {...c.common} style={{ width: 310, background: c.color, border: "1px solid #111", boxShadow: "inset 1px 1px 0 #6a6e78, 0 12px 26px rgba(0,0,0,.5)", font: "11px Tahoma, sans-serif", color: "#d8dce4" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, height: 14, padding: "0 4px", background: "repeating-linear-gradient(0deg,#c9a83a 0 1px,#5a4a10 1px 2px)", font: "bold 8px Tahoma", letterSpacing: ".2em", color: "#fff" }}>
        <span style={{ background: c.color, padding: "0 4px" }}>MYLAND PLAYER</span><span style={{ marginLeft: "auto", transform: "scale(.7)" }}>{c.sizeBtn}</span>
      </div>
      <div style={{ display: "flex", gap: 6, padding: 6 }}>
        <div style={{ width: 92, height: 52, background: "#000", boxShadow: "inset 1px 1px 0 #111, 1px 1px 0 #6a6e78", padding: "4px 6px" }}>
          <div style={{ font: "bold 22px 'Courier New', monospace", color: "#2bff3a", lineHeight: 1 }}>{fmt(c.t)}</div>
          <div style={{ marginTop: 4 }}><Bars on={c.playing} n={12} color="linear-gradient(0deg,#2bff3a,#f5e02a 60%,#ff4a2a)" h={14} /></div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ background: "#000", padding: "2px 4px", boxShadow: "inset 1px 1px 0 #111" }}>
            <Scroll text={`*** ${c.i + 1}. ${c.title} (${fmt(c.dur)}) ***`} style={{ font: "11px 'Courier New', monospace", color: "#2bff3a" }} />
          </div>
          <div style={{ font: "9px 'Courier New', monospace", color: "#2bff3a", margin: "3px 0" }}>128 kbps · 44 kHz · stereo</div>
          <Track c={c} bg="#1a1c21" fill="#7f8796" h={6} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 3, padding: "0 6px 6px" }}>
        <Btn onClick={() => c.go(-1)} label="Anterior" style={bevel}>{PREV}</Btn>
        <Btn onClick={() => { if (!c.playing) c.toggle(); }} label="Reproducir" style={bevel}>{PLAY}</Btn>
        <Btn onClick={() => { if (c.playing) c.toggle(); }} label="Pausar" style={bevel}>{PAUSE}</Btn>
        <Btn onClick={() => c.go(1)} label="Siguiente" style={bevel}>{NEXT}</Btn>
      </div>
    </div>
  );
}

function Chrome({ c }: { c: PlayerCtl }) {
  return (
    <div {...c.common} style={{ width: 300, height: 110, padding: 12, borderRadius: 55, display: "flex", alignItems: "center", gap: 10, position: "relative",
      background: `linear-gradient(180deg, #ffffff 0%, ${c.color} 45%, #8c96a4 55%, #eef1f5 100%)`, boxShadow: "inset 0 2px 2px #fff, 0 0 0 1px #7d8590, 0 14px 30px rgba(0,0,0,.45)" }}>
      <div style={{ flex: 1, minWidth: 0, height: "100%", borderRadius: 40, padding: "14px 20px", color: "#fff",
        background: "linear-gradient(180deg,#7cc4ff,#1f6fd6 55%,#0e4fa8)", boxShadow: "inset 0 2px 6px rgba(0,0,0,.4), inset 0 -1px 0 rgba(255,255,255,.4)" }}>
        <Scroll text={c.title} style={{ font: "700 15px 'Trebuchet MS', sans-serif" }} />
        <div style={{ font: "12px 'Trebuchet MS', sans-serif", opacity: .9 }}>{c.artist ? `${c.artist} · ` : ""}{fmt(c.t)}</div>
      </div>
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 74, height: 74, borderRadius: 37, color: "#fff",
        background: "radial-gradient(circle at 40% 28%, #e4f4ff 0, #57b0ff 35%, #0a58cf 78%)", boxShadow: "0 0 0 4px #e4e8ee, 0 0 0 5px #8c96a4, inset 0 -4px 8px rgba(0,20,80,.5)" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <div style={{ position: "absolute", top: -6, right: 30 }}>{c.sizeBtn}</div>
    </div>
  );
}

function Neon({ c }: { c: PlayerCtl }) {
  const ring: React.CSSProperties = { width: 34, height: 34, borderRadius: 17, color: c.color, background: "transparent", boxShadow: `inset 0 0 0 1.5px ${c.color}` };
  return (
    <div {...c.common} style={{ width: 270, padding: 14, borderRadius: 10, background: "#0b0a10", boxShadow: `0 0 0 1px ${c.color}, 0 0 18px color-mix(in srgb, ${c.color} 45%, transparent), 0 14px 30px rgba(0,0,0,.5)`, color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", font: "700 10px 'Courier New', monospace", letterSpacing: ".15em", color: c.color, marginBottom: 10 }}>
        <span>♥ NOW PLAYING</span><span style={{ marginLeft: "auto" }}>{c.sizeBtn}</span>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ width: 56, height: 56, borderRadius: 6, flex: "none", background: c.cover ? `url(${c.cover}) center / cover` : `linear-gradient(135deg, ${c.color}, #2a0a3a)`, boxShadow: `0 0 0 1px ${c.color}` }} />
        <div style={{ minWidth: 0 }}>
          <Scroll text={c.title} style={{ font: "700 15px system-ui, sans-serif" }} />
          <div style={{ font: "600 12.5px system-ui, sans-serif", color: c.color }}>{c.artist ?? (c.owner ? `@${c.owner}` : "")}</div>
        </div>
      </div>
      <Track c={c} bg="rgba(255,255,255,.15)" fill={c.color} h={4} />
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14, marginTop: 12 }}>
        <Btn onClick={() => c.go(-1)} label="Anterior" style={ring}>{PREV}</Btn>
        <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 48, height: 48, borderRadius: 24, color: "#fff", background: c.color, boxShadow: `0 0 14px ${c.color}` }}>{c.playing ? PAUSE : PLAY}</Btn>
        <Btn onClick={() => c.go(1)} label="Siguiente" style={ring}>{NEXT}</Btn>
      </div>
    </div>
  );
}

/** Spectrum rings around the cover: a real AnalyserNode when the song can be read, else a calm drawn ring. */
function Viz({ c }: { c: PlayerCtl }) {
  const N = 48;
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const a = c.audio.current;
    if (!c.playing || !a) return;
    let raf = 0, an: AnalyserNode | null = null;
    try {
      const w = window as unknown as { __mlCtx?: AudioContext; __mlSrc?: WeakMap<HTMLAudioElement, MediaElementAudioSourceNode> };
      if (a.crossOrigin !== "anonymous") throw new Error("no cors");
      w.__mlCtx ??= new AudioContext();
      w.__mlSrc ??= new WeakMap();
      const ctx = w.__mlCtx;
      let src = w.__mlSrc.get(a);
      if (!src) { src = ctx.createMediaElementSource(a); src.connect(ctx.destination); w.__mlSrc.set(a, src); }
      an = ctx.createAnalyser(); an.fftSize = 128; src.connect(an);
      void ctx.resume();
      const data = new Uint8Array(an.frequencyBinCount);
      setLive(true);
      const tick = () => {
        an!.getByteFrequencyData(data);
        for (let k = 0; k < N; k++) { const el = bars.current[k]; if (el) el.style.transform = `rotate(${(k * 360) / N}deg) translateY(-62px) scaleY(${0.25 + (data[k % data.length] / 255) * 1.4})`; }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch { setLive(false); }
    return () => { cancelAnimationFrame(raf); try { an?.disconnect(); } catch { /* */ } };
  }, [c.playing, c.audio]);
  return (
    <div {...c.common} style={{ width: 220, display: "grid", justifyItems: "center", gap: 10 }}>
      <div style={{ width: 200, height: 200, position: "relative", display: "grid", placeItems: "center" }}>
        {Array.from({ length: N }, (_, k) => (
          <span key={k} ref={el => { bars.current[k] = el; }} aria-hidden style={{ position: "absolute", left: 97, top: 92, width: 6, height: 16, borderRadius: 2, transformOrigin: "3px 8px",
            background: k % 2 ? "#ff4fa0" : c.color, transform: `rotate(${(k * 360) / N}deg) translateY(-62px) scaleY(${live ? 0.3 : 0.5 + ((k * 7) % 5) / 8})`,
            animation: !live && c.playing ? `rp-eq ${0.5 + (k % 4) * 0.15}s ease-in-out infinite alternate` : undefined }} />
        ))}
        <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ width: 104, height: 104, borderRadius: 52, color: "#fff", overflow: "hidden",
          background: c.cover ? `url(${c.cover}) center / cover` : "radial-gradient(circle, #2a2a3a, #0b0a14)", boxShadow: "0 0 0 6px #fffdf2" }}>
          <span style={{ width: 40, height: 40, borderRadius: 20, display: "grid", placeItems: "center", background: "rgba(0,0,0,.45)" }}>{c.playing ? PAUSE : PLAY}</span>
        </Btn>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, maxWidth: 220, padding: "4px 12px", borderRadius: 99, background: "#0b0a14", boxShadow: `0 0 0 1px ${c.color}`, color: "#fff", font: "600 12px system-ui, sans-serif" }}>
        <Scroll text={c.title} />{c.sizeBtn}
      </div>
    </div>
  );
}

function Mini({ c }: { c: PlayerCtl }) {
  const sm: React.CSSProperties = { width: 24, height: 24, borderRadius: 12, color: "#fff", background: "rgba(255,255,255,.18)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.4)" };
  return (
    <div {...c.common} style={{ width: 330, height: 40, display: "flex", alignItems: "center", gap: 6, padding: "0 10px 0 5px", borderRadius: 6,
      background: `linear-gradient(180deg, color-mix(in srgb, ${c.color} 60%, #fff), ${c.color} 50%, color-mix(in srgb, ${c.color} 75%, #000))`, boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 8px 18px rgba(0,0,0,.35)", color: "#fff" }}>
      <span style={{ width: 30, height: 30, borderRadius: 4, flex: "none", background: c.cover ? `url(${c.cover}) center / cover` : "rgba(0,0,0,.3)" }} />
      <Btn onClick={() => c.go(-1)} label="Anterior" style={sm}>{PREV}</Btn>
      <Btn onClick={c.toggle} label={c.playing ? "Pausar" : "Reproducir"} style={{ ...sm, width: 28, height: 28, borderRadius: 14, background: "rgba(255,255,255,.3)" }}>{c.playing ? PAUSE : PLAY}</Btn>
      <Btn onClick={() => c.go(1)} label="Siguiente" style={sm}>{NEXT}</Btn>
      <Scroll text={c.title} style={{ flex: 1, minWidth: 0, font: "700 12.5px 'Segoe UI', Tahoma, sans-serif", textShadow: "0 1px 1px rgba(0,0,0,.35)" }} />
      <div style={{ width: 40, flex: "none" }}><Track c={c} bg="rgba(255,255,255,.3)" fill="#fff" h={4} /></div>
    </div>
  );
}
