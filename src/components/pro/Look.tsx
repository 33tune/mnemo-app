"use client";
/**
 * A post's Pro look (Pro v2, 2026-11-30): the whole-post frame (a theme with personality, or a custom box), the pet
 * roaming inside it, and the blinkies decorating it. Everything is CSS; animations run only on screen.
 */
import React from "react";
import type { BoxDesign, PostDeco, PostLook, ThemeId } from "@/lib/proCore";
import { postPetsOf } from "@/lib/proCore";
import { petById } from "@/lib/pets";
import { PostBox } from "./ProBits";
import Blinkie from "./Blinkie";
import Sym from "./Sym";

export const THEME_INFO: Record<ThemeId, { label: string; ink: string; corner?: string; bar?: boolean; font?: string }> = {
  gothic: { label: "Gótico", ink: "#e8dcf5", corner: "✠" },
  scene: { label: "Scene", ink: "#000000", corner: "★" },
  win98: { label: "Windows 98", ink: "#000000", bar: true },
  kawaii: { label: "Kawaii", ink: "#d63f8c", corner: "♡" },
  matrix: { label: "Matrix", ink: "#33ff66" },
  aero: { label: "Aero", ink: "#123a6b", bar: true },
  emo: { label: "Emo", ink: "#ff9ccc", corner: "✝" },
  angel: { label: "Ángel", ink: "#6d6aa8", corner: "✧" },
};

/** The pet inside a post: roams over the whole box (over the text too, 2026-12-01), or sits / sleeps in a corner. */
export function PetRoam({ pet, live, size = 26, i = 0 }: { pet: NonNullable<PostLook["pet"]>; live: boolean; size?: number; i?: number }) {
  const sheet = petById(pet.kind);
  if (!sheet) return null;
  const mode = pet.mode ?? "roam";
  const a = mode === "roam" ? sheet.anims.walk : mode === "sit" ? sheet.anims.sit : sheet.anims.sleep;
  return (
    <span className={`ppet ppet--${mode}${sheet.facesRight ? " ppet--rf" : ""}`} data-pa={live && mode === "roam" ? "" : undefined} aria-hidden
      // Several pets (2026-12-01): each one starts its walk at another moment; sitting / sleeping ones line up.
      style={{ ["--ps" as string]: `${size}px`, ["--pd" as string]: `${-i * 4.7}s`, ...(mode !== "roam" && i ? { right: 4 + i * (size + 2) } : {}) }}>
      <span className="ppet__x"><span className="ppet__y">
        <span className={`ppet__s${mode === "roam" ? " ppet__s--walk" : ""}`}
          style={{ backgroundImage: `url(${sheet.sheet})`, backgroundSize: `${sheet.cols * size}px auto`, backgroundPosition: `0 ${-a.row * size}px`,
            ["--pn" as string]: a.frames, ["--pfx" as string]: `${-a.frames * size}px` }} />
        {mode === "sleep" && <span className="ppet__z">z</span>}
      </span></span>
    </span>
  );
}

/** How many columns the blinkies of a post take (2026-12-01): one blinkie keeps its size (normal / big / huge);
 * more than one go in a grid — long ones (150 / 234) 2 across, edge to edge of the post; buttons (88) 4 → 5 → 6
 * across, tighter the more there are. */
export function decoCols(items: PostDeco["items"]): number {
  const n = items.length;
  if (n <= 1) return 1;
  const long = items.some(b => b.kind !== "button");
  // 2026-12-01 v2 (pedido del usuario: "se achican mucho"): long ones always 2 across, edge to edge of the post.
  return long ? 2 : (n <= 4 ? 4 : n <= 8 ? 5 : 6);
}

/** The grid's width: each cell a little smaller the more columns there are (a post shrinks to its content, so it
 * needs a real width). */
function decoWidth(items: PostDeco["items"]): number {
  const cols = decoCols(items);
  const long = items.some(b => b.kind !== "button");
  const cell = long ? 120 : ({ 4: 66, 5: 56, 6: 48 } as Record<number, number>)[cols] ?? 48;
  return cols * cell + (cols - 1) * 3;
}

/** Blinkies decorating a post. */
export function DecoRow({ deco, live }: { deco: PostDeco; live: boolean }) {
  if (deco.items.length <= 1) {
    return (
      <span className={`pdeco pdeco--${deco.size}`}>
        {deco.items.map((b, i) => <Blinkie key={b.id + i} b={b} scale={deco.size} live={live} />)}
      </span>
    );
  }
  return (
    <span className="pdeco pdeco--grid" style={{ gridTemplateColumns: `repeat(${decoCols(deco.items)}, minmax(0, 1fr))`,
      ...(deco.items.some(b => b.kind !== "button") ? { width: "100%", minWidth: `min(${decoWidth(deco.items)}px, 100%)` } : { width: decoWidth(deco.items), maxWidth: "100%" }) }}>
      {deco.items.map((b, i) => <Blinkie key={b.id + i} b={b} live={live} style={{ width: "100%" }} />)}
    </span>
  );
}

// ── Boxes made in the box maker ─────────────────────────────────────────────
export const BOX_TEMPLATES: (Omit<BoxDesign, "id"> & { name: string })[] = [
  { name: "Gótico", bg: { kind: "solid", a: "#0d0b10" }, border: { style: "double", color: "#b7a9c9", w: 4 }, radius: 4, corner: "✝", bar: "none", ink: "#e8dcf5" },
  { name: "Scene", bg: { kind: "gradient", a: "#ff2fa6", b: "#00e5ff" }, border: { style: "dashed", color: "#000000", w: 3 }, radius: 6, corner: "★", bar: "none", ink: "#000000" },
  { name: "Windows 98", bg: { kind: "solid", a: "#c0c0c0" }, border: { style: "window", color: "#808080", w: 2 }, radius: 0, bar: "win98", ink: "#000000" },
  { name: "Kawaii", bg: { kind: "dots", a: "#fff0f8", b: "#ffd3ea" }, border: { style: "dotted", color: "#ff7ac0", w: 3 }, radius: 22, corner: "♡", bar: "none", ink: "#d63f8c" },
  { name: "Matrix", bg: { kind: "scanlines", a: "#000000", b: "#00ff55" }, border: { style: "neon", color: "#00ff55", w: 1 }, radius: 2, bar: "none", ink: "#33ff66" },
  { name: "Aero", bg: { kind: "vgradient", a: "#fdfefe", b: "#cfe6ff" }, border: { style: "solid", color: "#7ab8ff", w: 1 }, radius: 10, bar: "aero", ink: "#123a6b", fx: ["shadow"] },
  { name: "Emo", bg: { kind: "checker", a: "#121212", b: "#1f0a14" }, border: { style: "solid", color: "#ff2d7a", w: 2 }, radius: 4, corner: "☠", bar: "none", ink: "#ff9ccc" },
  { name: "Ángel", bg: { kind: "vgradient", a: "#ffffff", b: "#eef1ff" }, border: { style: "glow", color: "#e8d48a", w: 2 }, radius: 18, corner: "✧", bar: "none", ink: "#6d6aa8" },
  { name: "Y2K", bg: { kind: "glitter", a: "#b9c7ff", b: "#ff9de2" }, border: { style: "solid", color: "#ffffff", w: 2 }, radius: 16, corner: "✦", bar: "y2k", ink: "#1a1450", fx: ["shine"] },
  { name: "Estrellas", bg: { kind: "stars", a: "#0b0a24", b: "#fff7a8" }, border: { style: "glow", color: "#8a7bff", w: 1 }, radius: 14, corner: "☆", bar: "none", ink: "#f4f2ff", fx: ["breathe"] },
];

/**
 * v6 (5h): eight ready designs — each one a frame AND a bubble (and its letter / colors), applied whole.
 * Frame ids «d0…d7» say which one is on.
 */
export const POST_DESIGNS: { name: string; look: PostLook }[] = [
  { name: "MySpace 2006", look: {
    frame: { id: "d0", bg: { kind: "solid", a: "#e6eefa" }, border: { style: "solid", color: "#6699cc", w: 1 }, radius: 0, bar: "blurbs", ink: "#003399" },
    box: { bg: { kind: "color", color: "#ffffff" }, frame: "thin", frameColor: "#a8a8a8", radius: 18, shape: "bubble" },
    style: { color: "#1a1a1a", bg: "#ffffff" } } },
  { name: "Neón", look: {
    frame: { id: "d1", bg: { kind: "solid", a: "#0b0a10" }, border: { style: "neon", color: "#ff2d8a", w: 1 }, radius: 8, corner: "✖", bar: "none", ink: "#ffffff" },
    box: { bg: { kind: "color", color: "#ff2d8a" }, radius: 18, shape: "bubble", shadow: true },
    style: { color: "#ffffff", bg: "#ff2d8a" } } },
  { name: "Conversación", look: {
    frame: { id: "d2", bg: { kind: "vgradient", a: "#ffffff", b: "#eef5ff" }, border: { style: "solid", color: "#7ab0ec", w: 1 }, radius: 8, bar: "chat", ink: "#3a5372" },
    box: { bg: { kind: "gradient", color: "#e6f3ff", to: "#c9e3ff", angle: 180 }, frame: "thin", frameColor: "#8cc0f2", radius: 16, shape: "bubble" },
    style: { color: "#0d2a4a", bg: "#d8ecff" } } },
  { name: "Polaroid", look: {
    frame: { id: "d3", bg: { kind: "solid", a: "#fbfaf5" }, border: { style: "photo", color: "#fbfaf5", w: 2 }, radius: 2, bar: "none", ink: "#5a5148" },
    box: { bg: { kind: "color", color: "#ffe3ec" }, radius: 18, shape: "bubble" },
    style: { color: "#5a3445", bg: "#ffe3ec" } } },
  { name: "Cuaderno", look: {
    frame: { id: "d4", bg: { kind: "ruled", a: "#ffffff", b: "#bcd0ec" }, border: { style: "none", color: "#ffffff", w: 1 }, radius: 2, bar: "none", ink: "#333333", fx: ["shadow"] },
    box: { bg: { kind: "color", color: "#fff3a8" }, radius: 12, shape: "bubble", shadow: true },
    style: { color: "#3a3320", bg: "#fff3a8" } } },
  { name: "Glitter", look: {
    frame: { id: "d5", bg: { kind: "glitter", a: "#7a2fd0", b: "#ff8de0" }, border: { style: "none", color: "#ffffff", w: 1 }, radius: 14, bar: "none", ink: "#ffffff", fx: ["shine"] },
    box: { bg: { kind: "gradient", color: "#ffffff", to: "#f1e6ff", angle: 180 }, radius: 18, shape: "bubble", shadow: true },
    style: { color: "#4a1f80", bg: "#ffffff" } } },
  { name: "Terminal", look: {
    frame: { id: "d6", bg: { kind: "solid", a: "#0d0f0e" }, border: { style: "solid", color: "#2a2d2b", w: 1 }, radius: 8, bar: "term", ink: "#4ae36b" },
    box: { bg: { kind: "color", color: "#103a1c" }, frame: "thin", frameColor: "#2f8f47", radius: 14, shape: "bubble" },
    style: { font: "Courier New", color: "#c9ffd6", bg: "#103a1c" } } },
  { name: "Cromo", look: {
    frame: { id: "d7", bg: { kind: "vgradient", a: "#1d2633", b: "#0d131c" }, border: { style: "chrome", color: "#dfe3ea", w: 3 }, radius: 14, bar: "none", ink: "#e7ecf3" },
    box: { bg: { kind: "gradient", color: "#bfe6ff", to: "#5fb2f0", angle: 180 }, frame: "thin", frameColor: "#d9f1ff", radius: 18, shape: "bubble", shadow: true },
    style: { color: "#06223d", bg: "#8fd0fb" } } },
];

export function boxBgCss(bg: BoxDesign["bg"]): string {
  const a = bg.a, c = bg.b ?? "#ffffff";
  switch (bg.kind) {
    case "gradient": return `linear-gradient(135deg, ${a}, ${c})`;
    case "vgradient": return `linear-gradient(180deg, ${a}, ${c})`;
    case "stripes": return `repeating-linear-gradient(135deg, ${a} 0 10px, ${c} 10px 20px)`;
    case "checker": return `repeating-conic-gradient(${a} 0 25%, ${c} 0 50%) 0 0 / 16px 16px`;
    case "dots": return `radial-gradient(${c} 2.5px, transparent 3px) 0 0 / 14px 14px, ${a}`;
    case "stars": return `radial-gradient(${c} 1.2px, transparent 1.8px) 7px 9px / 37px 29px, radial-gradient(${c} 0.9px, transparent 1.5px) 22px 3px / 47px 41px, radial-gradient(${c} 1px, transparent 1.6px) 13px 21px / 29px 37px, ${a}`;
    case "glitter": return `radial-gradient(#ffffff 1px, transparent 1.6px) 0 0 / 9px 11px, radial-gradient(${c} 1.2px, transparent 2px) 4px 5px / 12px 10px, ${a}`;
    case "ruled": return `linear-gradient(90deg, transparent 22px, #e8838f 22px 23.5px, transparent 23.5px), repeating-linear-gradient(180deg, ${a} 0 21px, ${c} 21px 22px)`;
    case "scanlines": return `repeating-linear-gradient(0deg, color-mix(in srgb, ${c} 9%, transparent) 0 1px, transparent 1px 3px), ${a}`;
    default: return a;
  }
}
function boxBorderCss(bd: BoxDesign["border"], shadow: boolean): React.CSSProperties {
  const c = bd.color, w = bd.w;
  const drop = shadow ? "0 8px 22px rgba(0,0,0,.35)" : "";
  const join = (...x: string[]) => x.filter(Boolean).join(", ") || undefined;
  switch (bd.style) {
    case "none": return { boxShadow: join(drop) };
    case "double": return { border: `${Math.max(3, w)}px double ${c}`, boxShadow: join(drop) };
    case "dashed": case "dotted": return { border: `${w}px ${bd.style} ${c}`, boxShadow: join(drop) };
    case "neon": return { border: `${w}px solid ${c}`, boxShadow: join(`0 0 10px color-mix(in srgb, ${c} 60%, transparent)`, `0 0 24px color-mix(in srgb, ${c} 28%, transparent)`, `inset 0 0 8px color-mix(in srgb, ${c} 30%, transparent)`, drop) };
    case "glow": return { border: `${w}px solid ${c}`, boxShadow: join(`0 0 16px color-mix(in srgb, ${c} 55%, transparent)`, drop) };
    case "chrome": return { border: `${w}px solid #dfe3ea`, boxShadow: join("0 0 0 1px #7d8590", "inset 0 1px 0 #ffffff", "inset 0 0 0 1px #9aa2ad", drop) };
    case "photo": return { border: `${Math.max(8, w * 4)}px solid ${c}`, borderBottomWidth: Math.max(26, w * 12), boxShadow: join("0 6px 18px rgba(0,0,0,.35)", drop) };
    case "window": return { border: `${w}px solid`, borderColor: `#ffffff ${c} ${c} #ffffff`, boxShadow: join("inset -1px -1px 0 #404040, inset 1px 1px 0 #dfdfdf", drop) };
    default: return { border: `${w}px solid ${c}`, boxShadow: join(drop) };
  }
}
const BAR: Record<Exclude<BoxDesign["bar"], "none">, { bar: React.CSSProperties; btn: React.CSSProperties }> = {
  win98: { bar: { background: "linear-gradient(90deg, #000080, #1084d0)", color: "#fff" }, btn: { background: "#c0c0c0", color: "#000", border: "1px solid", borderColor: "#fff #404040 #404040 #fff" } },
  aero: { bar: { background: "linear-gradient(#e9f4ff, #bcdcff)", color: "#1a4f8f", borderBottom: "1px solid #9cc8f5" }, btn: { borderRadius: 3, background: "linear-gradient(#fff, #cfe3fb)", color: "#1a4f8f", border: "1px solid #8fb9e8" } },
  y2k: { bar: { background: "linear-gradient(90deg, #ff9de2, #9dd7ff, #c6f432)", color: "#1a1450" }, btn: { borderRadius: 8, background: "rgba(255,255,255,.7)", color: "#1a1450" } },
  blurbs: { bar: { background: "#6699cc", color: "#ffffff" }, btn: { display: "none" } },
  chat: { bar: { background: "linear-gradient(#5aa8ff, #1f6fd6)", color: "#ffffff", borderBottom: "1px solid #1a5fb8" }, btn: { display: "none" } },
  term: { bar: { background: "#1d1f22", color: "#9aa0a6", borderBottom: "1px solid #000" }, btn: { width: 10, height: 10, borderRadius: 5 } },
};
const TERM_DOTS = ["#ff5f57", "#febc2e", "#28c840"];
/** The bar's label: «handle.exe», «handle ✦», «handle's blurbs», «Conversación», nothing (console). */
function barLabel(bar: Exclude<BoxDesign["bar"], "none">, handle: string): string {
  return bar === "y2k" ? `${handle} ✦` : bar === "blurbs" ? `${handle}'s blurbs` : bar === "chat" ? "Conversación" : bar === "term" ? "" : `${handle}.exe`;
}

/** A box from the box maker around the post. */
export function BoxFrame({ box, handle, live, compact, pet, children }: { box: BoxDesign; handle: string; live: boolean; compact?: boolean; pet?: React.ReactNode; children: React.ReactNode }) {
  const pad = compact ? 9 : 12, side = box.corner ? (compact ? 20 : 22) : compact ? 11 : 14;
  const fx = box.fx ?? [];
  const bw = box.border.style === "none" ? 0 : box.border.style === "double" ? Math.max(3, box.border.w) : box.border.w;
  return (
    <div className="pbox pth" data-pa={live ? "" : undefined}
      style={{ padding: `${pad}px ${side}px`, margin: "4px 0", background: boxBgCss(box.bg), borderRadius: box.radius, color: box.ink,
        ...boxBorderCss(box.border, fx.includes("shadow")), ["--pf1" as string]: box.border.color }}>
      {box.bar !== "none" && (
        <div className="pth__bar" style={{ ...BAR[box.bar].bar, margin: `-${pad}px -${side}px 10px`, borderRadius: `${Math.max(0, box.radius - bw)}px ${Math.max(0, box.radius - bw)}px 0 0` }}>
          {box.bar === "term" && TERM_DOTS.map(c => <span key={c} className="pth__btn" style={{ ...BAR.term.btn, background: c }} />)}
          <b data-no-i18n={box.bar === "chat" ? undefined : ""}>{barLabel(box.bar, handle)}</b>
          {box.bar !== "term" && ["_", "□", "×"].map(g => <span key={g} className="pth__btn" style={BAR[box.bar as "win98"].btn}>{g}</span>)}
        </div>
      )}
      {box.corner && (box.bar === "none" ? ["tl", "tr", "bl", "br"] : ["bl", "br"]).map(c => <span key={c} className={`pth__c pth__c--${c}`} aria-hidden style={{ color: box.border.style === "none" ? box.ink : box.border.color }}><Sym s={box.corner} /></span>)}
      {fx.includes("breathe") && <span className="pbox__halo" aria-hidden />}
      {fx.includes("holo") && <span className="pbox__holo" aria-hidden />}
      {fx.includes("shine") && <span className="pbox__shine" aria-hidden />}
      {pet}
      <div className="pth__in">{children}</div>
    </div>
  );
}

/** The whole post's frame: a theme, a custom box, or nothing. `handle` names the window of Win98 / Aero. */
export function LookFrame({ look, handle, live, children, compact }: { look: PostLook; handle: string; live: boolean; children: React.ReactNode; compact?: boolean }) {
  const list = postPetsOf(look);
  const pet = list.length ? <>{list.map((p, i) => <PetRoam key={p.kind + i} pet={p} live={live} size={compact ? 22 : 26} i={i} />)}</> : null;
  if (look.frame) return <BoxFrame box={look.frame} handle={handle} live={live} compact={compact} pet={pet}>{children}</BoxFrame>;
  if (look.theme) {
    const t = THEME_INFO[look.theme];
    return (
      <div className={`pth pth--${look.theme}`} style={compact ? { padding: t.corner ? "9px 20px" : "9px 11px" } : undefined}>
        {t.bar && (
          <div className="pth__bar" style={compact ? { margin: `-9px ${t.corner ? -20 : -11}px 8px` } : undefined}>
            <b>{handle}.exe</b><span className="pth__btn">_</span><span className="pth__btn">□</span><span className="pth__btn">×</span>
          </div>
        )}
        {t.corner && ["tl", "tr", "bl", "br"].map(c => <span key={c} className={`pth__c pth__c--${c}`} aria-hidden><Sym s={t.corner!} /></span>)}
        {pet}
        <div className="pth__in">{children}</div>
      </div>
    );
  }
  if (look.card || pet) {
    return (
      <PostBox box={look.card} defaultShape="round" under={pet}
        base={{ display: "block", ...(look.card ? { padding: compact ? "8px 10px" : "10px 12px", margin: "4px 0" } : { padding: pet ? "6px 0" : undefined }) }} inner={{ display: "block" }}>
        {children}
      </PostBox>
    );
  }
  return <>{children}</>;
}

/** The ink the name / time use on this look (null = the wall's own). */
export function lookInk(look: PostLook): string | null {
  if (look.frame) return look.frame.ink;
  return look.theme ? THEME_INFO[look.theme].ink : null;
}

const THEME_SWATCH: Record<ThemeId, string> = {
  gothic: "#0d0b10", scene: "linear-gradient(135deg,#ff2fa6,#00e5ff)", win98: "#c0c0c0", kawaii: "#fff0f8",
  matrix: "#000", aero: "linear-gradient(#fdfefe,#bcdcff)", emo: "repeating-conic-gradient(#000 0 25%,#ff2d7a 0 50%) 0 0/8px 8px", angel: "linear-gradient(#fff,#eef1ff)",
};
/** A small square that stands for a look (buttons, chips). */
export function lookSwatch(l: PostLook | undefined): { background: string; border?: string } {
  if (!l) return { background: "transparent" };
  if (l.frame) {
    const b = l.frame.border;
    return { background: boxBgCss(l.frame.bg), border: b.style === "none" ? undefined : `${b.style === "double" ? 3 : 2}px ${b.style === "dashed" || b.style === "dotted" || b.style === "double" ? b.style : "solid"} ${b.color}` };
  }
  if (l.theme) return { background: THEME_SWATCH[l.theme] };
  const bg = l.card?.bg ?? l.box?.bg;
  if (bg?.kind === "gradient" && bg.color) return { background: `linear-gradient(135deg, ${bg.color}, ${bg.to ?? bg.color})` };
  return { background: bg?.color ?? l.style?.bg ?? "#2a2733" };
}
