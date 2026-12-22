"use client";
/** Pocket OS: small shared pieces (icons, colors, the look as CSS variables). Ported from the approved prototype. */
import { readableOn } from "@/lib/wall";
import React from "react";
import { SHELL_ICON } from "@/components/os/shellLogic";
import { getFontStyle } from "@/lib/fontList";
import { WALLPAPERS, isHouseWallpaper, type Pal, type PocketApp, type PocketLook } from "@/lib/pocket";

export const PATH = {
  wall: SHELL_ICON.wall, friends: SHELL_ICON.social, bell: SHELL_ICON.bell, home: SHELL_ICON.home, plus: SHELL_ICON.note, edit: SHELL_ICON.edit,
  mp3: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  repost: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  frags: "M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  back: "M15 5l-7 7 7 7", flip: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  close: "M6 6l12 12M18 6L6 18", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  play: "M7 4l13 8-13 8z", pause: "M7 4h4v16H7zM13 4h4v16h-4z",
  eyeOff: "M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15.6 15.6 0 0 1-2.6 3.1M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.7 8.7 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  board: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z", notes: "M5 4h14v10l-6 6H5zM13 20v-6h6", apps: "M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z",
  shelf: "M4 3h16v18H4zM4 10.5h16M4 16.5h16M7 10.5V6h2.5v4.5M11.5 10.5V7.5h3v3M8 16.5v-3h3v3M14 16.5v-4.5h2.5v4.5",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4", star: "M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z", next: "M9 5l7 7-7 7",
  share: "M12 15V4M7 9l5-5 5 5M5 14v5h14v-5", dots: "M5 12h.01M12 12h.01M19 12h.01", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", check: "M5 12.5l4.5 4.5L19 7.5", undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
};
export type IconName = keyof typeof PATH;
export function Icon({ n, s = 18, w = 1.8, fill }: { n: IconName; s?: number; w?: number; fill?: boolean }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATH[n]} />
    </svg>
  );
}

const PALETTES: Record<"multi" | "pastel", Record<PocketApp, string>> = {
  multi: { wall: "#E8338A", friends: "#1BA1E2", mp3: "#F09609", frags: "#8CBF26", settings: "#6D6D78", board: "#2A7FD1", notes: "#F5C518", shelf: "#8E5CF0", apps: "#6D6D78" },
  pastel: { wall: "#FFB3D1", friends: "#AFD9FF", mp3: "#FFD9A3", frags: "#C4EBA8", settings: "#D6CFF2", board: "#A9D3FF", notes: "#FFEE8A", shelf: "#D8C4FF", apps: "#D6CFF2" },
};
export function onColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => { const c = v / 255; return c <= 0.04 ? c / 12.9 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#17151c" : "#ffffff";
}
export const palColor = (look: PocketLook, pal: Pal, app: PocketApp) =>
  pal === "multi" || pal === "pastel" ? PALETTES[pal][app] : pal === "accent" ? look.accent : look.theme === "light" ? "#2a2830" : "#3a3940";
/** `a` over `b` at `t` (0–1), both #rrggbb: what a see-through tile looks like, to pick its text. */
function mixHex(a: string, b: string, t: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(a); if (!m) return b;
  const x = parseInt(m[1], 16), y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) * t + ((y >> s) & 255) * (1 - t));
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, "0")).join("")}`;
}
/** --pk-c (the color) and --pk-on (readable text on it) for a tile or an icon. Glass tiles mix the color with the
 * theme's base, so they get their own text color (--pk-on-gd dark glass, --pk-on-gl light glass); --pk-c-dk is the
 * color itself when it reads on a dark face (BlackBerry icons), else white. A black or white pick never melts in. */
export const cVars = (c: string): React.CSSProperties => ({
  ["--pk-c" as string]: c, ["--pk-on" as string]: onColor(c),
  ["--pk-on-gd" as string]: onColor(mixHex(c, "#141218", 0.4)), ["--pk-on-gl" as string]: onColor(mixHex(c, "#ffffff", 0.7)),
  ["--pk-c-dk" as string]: readableOn(c, "#23272d"),
});

/** House wallpapers are drawn by Pocket OS; "card" and "own" are the back's CardLayers (today's background). */
export const wallCss = (look: PocketLook): string => (isHouseWallpaper(look.wallpaper) ? WALLPAPERS[look.wallpaper].css : "transparent");

/** The font family's class (letter tweaks of the prototype): mono / round / serif / sans. */
export function fontClass(font: string | undefined): "mono" | "round" | "serif" | "sans" {
  if (!font) return "sans";
  if (/mono|courier|terminal|vt323|press start/i.test(font)) return "mono";
  if (/quicksand|nunito|rounded|comic/i.test(font)) return "round";
  if (/serif|playfair|georgia|times|garamond|lora/i.test(font) && !/sans/i.test(font)) return "serif";
  return "sans";
}

export function lookVars(look: PocketLook): React.CSSProperties {
  const light = look.theme === "light";
  return {
    ["--pk-wall" as string]: wallCss(look), ["--pk-dim" as string]: String(look.dim / 100), ["--pk-accent" as string]: look.accent,
    ["--pk-r" as string]: `${Math.min(24, look.radius)}px`,
    ["--pk-ink" as string]: look.ink ?? (light ? "#17151c" : "#F5F5F7"),
    ["--pk-ink2" as string]: look.ink ? `color-mix(in srgb, ${look.ink} 66%, transparent)` : light ? "rgba(23,21,28,.62)" : "rgba(245,245,247,.66)",
    ["--pk-panel" as string]: light ? "rgba(255,255,255,.72)" : "rgba(18,16,21,.62)", ["--pk-line" as string]: light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.12)",
    ["--pk-font" as string]: look.font ? getFontStyle(look.font) : "var(--font-sans), system-ui, sans-serif",
  };
}
export const phoneClass = (look: PocketLook) =>
  `pk-phone pk-t-${look.theme} pk-ts-${look.tileStyle} pk-ic-${look.iconStyle} pk-nav-${look.nav} pk-fx-${look.fx} pk-f-${fontClass(look.font)}${look.live ? " pk-live" : ""}`;

export function Choice({ value, onChange, options, locked }: { value: string; onChange: (v: string) => void; options: [string, string][]; locked?: boolean }) {
  return (
    <div className="pk-choice" role="radiogroup">
      {options.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}>
          {label}{locked && value !== id && <span className="pk-lockdot" aria-label="Premium"><Icon n="lock" s={10} w={2.4} /></span>}
        </button>
      ))}
    </div>
  );
}
