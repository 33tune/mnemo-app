"use client";
/**
 * Pocket OS › the MP3 widget (2026-12-24): the chosen player (iPod, Windows Media, BlackBerry, Minimal) as a small
 * working device, with no frame or name around it. Same colors and same audio as the big one (PocketMp3).
 *
 * Two designs per player, picked by the box's shape: SQUARE (screen over controls; it also grows tall) and LONG (one
 * row). Each is drawn at a base size and scaled as a whole, so the letters and buttons grow with the widget, and the
 * screen takes the rest of the box: any size the owner drags it to is filled.
 */
import React from "react";
import type { Music } from "./PocketMp3";
import "@/styles/pocket-mini.css";

const ICON = { prev: "M6 5v14M19 5L9 12l10 7z", next: "M18 5v14M5 5l10 7-10 7z", play: "M7 4l13 8-13 8z", pause: "M5 3h5v18H5zM14 3h5v18h-5z",
  music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" };
const I = ({ n, s }: { n: keyof typeof ICON; s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={n === "music" ? "none" : "currentColor"} stroke="currentColor" strokeWidth={n === "pause" ? 0 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[n]} /></svg>
);
const fmt = (s: number) => (s > 0 && isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const artOf = (k: number) => `linear-gradient(145deg, hsl(${(300 + k * 70) % 360} 85% 72%), hsl(${(250 + k * 70) % 360} 70% 38%))`;

export const isLong = (w: number, h: number) => w / h >= 1.5;
/** How much the base design grows or shrinks to the box. */
export const miniScale = (w: number, h: number) => {
  const [bw, bh] = isLong(w, h) ? [200, 92] : [168, 158];
  return Math.max(0.5, Math.min(1.9, w / bw, h / bh));
};

export default function MiniPlayer({ music: m, w, h, open }: { music: Music; w: number; h: number; open: () => void }) {
  const long = isLong(w, h), s = miniScale(w, h), skin = m.cfg.skin, look = m.lookOf(skin), t = m.track;
  const pct = t && t.dur > 0 ? Math.min(100, (m.t / t.dur) * 100) : 0;
  const tap = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  const B = (n: "prev" | "next" | "pp", size: number, cls = "") => (
    <button type="button" className={`mp-b mp-b--${n} ${cls}`} disabled={!t} onClick={tap(n === "pp" ? m.toggle : () => m.go(n === "prev" ? -1 : 1))}
      aria-label={n === "pp" ? (m.playing ? "Pausar" : "Reproducir") : n === "prev" ? "Anterior" : "Siguiente"}>
      <I n={n === "pp" ? (m.playing ? "pause" : "play") : n} s={size} />
    </button>
  );
  const seek = <span className="mp-seek" onClick={e => { e.stopPropagation(); if (!t?.dur) return; const r = e.currentTarget.getBoundingClientRect(); m.seek(((e.clientX - r.left) / r.width) * t.dur); }}><i style={{ width: `${pct}%` }} /></span>;
  const title = <b className="mp-title" data-no-i18n={t ? "" : undefined}>{t?.title ?? "Sin canciones"}</b>;
  const by = <span className="mp-by" data-no-i18n={t ? "" : undefined}>{t ? `@${t.artist}` : ""}</span>;
  const times = <span className="mp-times"><span>{fmt(m.t)}</span><span>{t ? fmt(t.dur) : "0:00"}</span></span>;
  const art = <span className="mp-art" style={{ background: t ? artOf(m.i) : "#26262b" }}><I n="music" s={18} /></span>;
  const screen = (cls: string, children: React.ReactNode) => <div className={cls} onClick={tap(open)} role="button" tabIndex={0} aria-label="Abrir el reproductor" onKeyDown={e => { if (e.key === "Enter") open(); }}>{children}</div>;
  const root = (cls: string, children: React.ReactNode, vars?: Record<string, string>) => (
    <div className="mp" style={{ width: w / s, height: h / s, transform: `scale(${s})`, ...vars }}>
      <div className={`mp-dev mp--${long ? "long" : "sq"}${long && w / s < 270 ? " mp--short" : ""} mp-${skin} ${cls}${m.playing ? " on" : ""}`}>{children}</div>
    </div>
  );

  if (skin === "ipod") return root(`pk-x-ipod pk-ipod--${look.c}`, <>
    {screen(`mp-lcd pk-lcd--${look.v}`, <>{!long && h / s > 210 && art}{title}{h / s > 164 && by}{seek}{times}</>)}
    <div className="mp-wheel"><span className="mp-menu" onClick={tap(open)}>MENU</span>{B("prev", 10)}{B("next", 10)}{B("pp", 13)}</div>
  </>);
  if (skin === "wmp") return root(`pk-x-wmp pk-wmp--${look.c}`, <>
    {screen("mp-vis", <>
      <span className={`mp-viz mp-viz--${look.v}`} aria-hidden="true">
        {look.v === "bars" ? [...Array(18)].map((_, k) => <i key={k} style={{ height: `${28 + ((k * 47) % 62)}%`, animationDelay: `${(k * 37) % 400}ms` }} />)
          : look.v === "wave" ? <svg viewBox="0 0 300 120" preserveAspectRatio="none"><path stroke="#39e7ff" d="M0 60 Q 25 10 50 60 T 100 60 T 150 60 T 200 60 T 250 60 T 300 60" /><path stroke="#ff4fd8" d="M0 60 Q 25 100 50 60 T 100 60 T 150 60 T 200 60 T 250 60 T 300 60" /></svg> : null}
      </span>
      <span className="mp-cap">{title}{!long && by}</span></>)}
    {seek}
    <div className="mp-ctl">{B("prev", 9)}{B("pp", 14)}{B("next", 9)}<span className="mp-clock">{fmt(m.t)}</span></div>
  </>);
  if (skin === "bb") return root(`pk-x-bb pk-bb--${look.c}`, <>
    <i className="mp-led" aria-hidden="true" />
    {screen("mp-scr", <>{art}<span className="mp-meta">{title}{by}{seek}</span></>)}
    <div className="mp-keys">{B("prev", 11)}{B("pp", 12, "mp-ball")}{B("next", 11)}</div>
  </>);
  return root(`mp-min--${look.v}`, <>
    {screen("mp-cover", <>{art}<span className="mp-meta">{title}{by}</span></>)}
    <div className="mp-row">{B("prev", 14)}{B("pp", 14)}{B("next", 14)}</div>
    {seek}
  </>, { "--mx": look.c, "--mart": t ? artOf(m.i) : "#161618" });
}
