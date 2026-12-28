/**
 * Temas de las cajas (propuesta, 2026-12-26). Each one is a handful of small pictures (public/temas, 2–37 KB each, the same
 * for everybody) placed over a background: a post only keeps which one it uses and its variant, never a picture.
 * Data only; ArtBox.tsx draws it.
 */
import type { CSSProperties } from "react";
import type { PostLook } from "./proCore";
import { MORE_BOXES, MORE_IDS } from "./artBoxesMore";
import { DARK_BOXES, DARK_IDS } from "./artBoxesDark";
import { MARCO_BOXES, MARCO_IDS } from "./artBoxesMarcos";
import { INK_BOXES, INK_IDS } from "./artBoxesInk";
import { INK, type InkName } from "./inkSizes";
import { SKY_BOXES, SKY_IDS } from "./artBoxesSky";

const FIRST_IDS = ["vampire", "aero", "coquette", "ocean", "flames"] as const;
export const ART_IDS = [...FIRST_IDS, ...MORE_IDS, ...SKY_IDS, ...DARK_IDS, ...INK_IDS, ...MARCO_IDS] as const;
export type ArtId = typeof ART_IDS[number];

/** Something drawn with CSS (`.abx-<cls>` in post-tiles.css): a window, a toolbar, a bar code. */
export interface ArtCss { at: "css"; cls: string; style?: CSSProperties; over?: boolean; moves?: boolean; move?: undefined }
export interface ArtPic {
  img: string;
  /** Where it hangs. "x" = a strip across; "frame" = around everything (nine slices). */
  at: "tl" | "tr" | "bl" | "br" | "t" | "b" | "xt" | "xb" | "frame";
  /** Width: [min px, % of the box, max px]. A strip: the width of one repeat in px. A frame: its thickness. */
  w: [number, number, number] | number;
  /** Nudge (px; positive = inwards). Negative = out of the box. */
  dx?: number; dy?: number;
  flip?: string;
  /** A frame: `h` = its top (and bottom), `hb` = its bottom, `w` = its sides; `slice` in the picture's px, like border-image. A strip: `h` = its height. */
  slice?: number | string; repeat?: "round" | "stretch" | "stretch round"; out?: number; h?: ArtPic["w"]; hb?: ArtPic["w"];
  opacity?: number; filter?: string;
  /** On top of the panel (a pin). */
  over?: boolean;
  /** How it moves while the box is live (`abx-<name>` in post-tiles.css), seconds per turn and when it starts. */
  move?: ArtMove;
  /** Lies flat: no shadow under it. */
  flat?: boolean;
}
/** A flat drawing in one ink of the theme's palette (artBoxesInk.ts). Everything is in cells. */
export interface ArtInk {
  at: "ink"; svg: InkName;
  /** Which color of `pal`. */
  c: number;
  /** From which edge ("c" = the middle) and how far. */
  x: ["l" | "r" | "c", number]; y: ["t" | "b", number];
  /** It repeats across, down or both, to the end of the box (`rows` = only so many). */
  rep?: "x" | "y" | "xy"; rows?: number;
  /** It brings its own colors. */
  raw?: boolean;
  flip?: string; soft?: number; over?: boolean; move?: ArtMove;
}
/**
 * A frame that never stretches (cut by docs/temas-marcos/cortar.py). `mc_<img>` = its corners and a plain stretch that grows
 * unseen; `mc_<img>_o` = its ornaments: as many whole ones as fit along each side. All in cells (1 cell = 3 px of the picture).
 */
export interface ArtMarco {
  at: "marco"; img: string;
  /** Its corners: top, sides, bottom. `orn`: the same for the ornaments. */
  cut: [number, number, number]; orn?: [number, number, number];
  /** Drawn as it is, not in pixels. `tile`: between corners goes a short piece that repeats whole. `loose`: only ornaments, no edge. */
  smooth?: true; tile?: true; loose?: true;
  /** One that goes in the middle of the top and never repeats: width, height. */
  one?: [number, number];
  move?: undefined; over?: undefined;
}
export type ArtMove = [name: "float" | "swing" | "sway" | "twinkle" | "spin" | "beat" | "rise" | "drift" | "wind" | "flutter" | "climb" | "burn" | "blink" | "glow" | "nudge", seconds?: number, delay?: number];
export type ArtLayer = ArtPic | ArtCss | ArtInk | ArtMarco;
export interface ArtVariant { name: string; dot: string; filter?: string; ink?: string; a?: string; pal?: string[] }
export interface ArtBoxDef {
  id: ArtId; name: string; group: "kawaii" | "suaves" | "oscuras" | "extremos" | "internet" | "mundos";
  /** The flat color that stands for it (contrast, swatches). */
  a: string; ink: string; font: string;
  bg: string; radius?: number | string; border?: string; shadow?: string; glow?: string;
  /** Room for its ornaments: top, sides, bottom (px at 260 px wide). */
  pad: [number, number, number];
  /** An ink theme: the words' margins in cells (top, right, bottom, left) instead of `pad`. */
  room?: [number, number, number, number];
  /** A theme with a cut frame: how its cell grows (`MARCO_STEPS`), the room for the words in cells (top, sides, bottom) and where the background starts. */
  marco?: { grow: MarcoGrow; room: [number, number, number]; bg: number;
    /** With only a picture in it: how much of the background stays around it, so the frame is not lost over the photo. */
    mat?: [number, number, number] };
  /** Its words go in the middle. */
  center?: boolean;
  /** The outline of the box when it is not a rectangle (`.abx__bg--<shape>`). */
  shape?: "scallop" | "zigzag" | "jag" | "rough" | "cross";
  /** The background starts this far from the edge (a frame that hangs out). */
  inset?: number;
  /** What the words sit on, and how that panel looks. */
  glass?: string; panel?: CSSProperties;
  /** Light around it: `neon` (its color, breathing while the box is live), `halo` (a wide soft one) or `hard` (a flat shadow, like a sticker). */
  aura?: ["neon" | "halo" | "hard", string];
  /** Where a post that is only a picture shows it: inside its window, its glitter… (CSS inset, its corners, and the room of who posted it: sides, bottom).
   * Without it, the picture is the whole background and the frame goes over it. */
  photo?: [inset: string, radius: number, foot: [number, number]];
  /** Dark words over a picture: a light halo behind them. */
  halo?: boolean;
  layers: ArtLayer[];
  variants: ArtVariant[];
}
const F = "scaleX(-1)", V = "scaleY(-1)", FV = "scale(-1, -1)";
const corners = (img: string, w: ArtPic["w"]): ArtLayer[] => [{ img, at: "tl", w }, { img, at: "tr", w, flip: F }, { img, at: "bl", w, flip: V }, { img, at: "br", w, flip: FV }];
const pic = (n: string, pos = "center") => `url(/temas/${n}.webp) ${pos} / cover`;

const FIRST: ArtBoxDef[] = [
  { id: "aero", name: "Burbujas", group: "internet", a: "#e6f6ff", ink: "#0b3f6b", font: "Quicksand", bg: pic("bg_aero", "50% 70%"), radius: 18, border: "2px solid rgba(255, 255, 255, .85)", glow: "0 2px 14px rgba(40, 160, 255, .45)", pad: [12, 12, 12], glass: "linear-gradient(180deg, rgba(255,255,255,.88), rgba(255,255,255,.62) 48%, rgba(255,255,255,.5) 49%, rgba(255,255,255,.74))",
    layers: [{ img: "bubble", at: "tr", w: [30, 15, 54], dx: -7, dy: -8, move: ["float", 5] }, { img: "bubble", at: "bl", w: [18, 8, 28], dx: -5, dy: 26, move: ["rise", 6] }, { img: "bubble", at: "br", w: [11, 4, 16], dx: 4, dy: 34, move: ["rise", 4.6, -2] }],
    variants: [{ name: "Cielo", dot: "#35a8f0" }, { name: "Rosa", dot: "#ff8ac4", filter: "hue-rotate(118deg)", ink: "#6b1450" }, { name: "Durazno", dot: "#ffb03a", filter: "hue-rotate(-168deg) saturate(1.1)", ink: "#6b3208" }] },
  { id: "coquette", name: "Moñito", group: "kawaii", a: "#f9aac8", ink: "#6d1238", font: "Dancing Script", bg: pic("bg_satin"), radius: 6, pad: [54, 24, 22],
    layers: [{ img: "pearls", at: "frame", w: 11, slice: 24, repeat: "round" }, { img: "bow_pink", at: "t", w: [82, 36, 104], dy: -12, move: ["swing", 3.6] }],
    variants: [{ name: "Rosa", dot: "#ff9cc6" }, { name: "Lila", dot: "#c3a2ff", filter: "hue-rotate(-70deg)", ink: "#3d1d7a" }, { name: "Cereza", dot: "#c4163c", filter: "saturate(2.3) brightness(.68) hue-rotate(14deg)", ink: "#fff0f3", a: "#a3203f" }] },
  { id: "ocean", aura: ["neon", "#6ff0ff"], name: "Sirena", group: "mundos", a: "#0a6f9e", ink: "#f2ffff", font: "Quicksand", bg: pic("bg_agua"), radius: 18, border: "2px solid #a8f3ff", shadow: "inset 0 0 40px rgba(0, 40, 90, .45)", pad: [30, 18, 14],
    layers: [{ img: "shell", at: "tr", w: [46, 19, 84], dx: -9, dy: -11, flip: "rotate(10deg)" }, { img: "bubble", at: "bl", w: [16, 8, 26], dx: 6, dy: 46, move: ["rise", 6] }, { img: "bubble", at: "br", w: [24, 10, 36], dx: 16, dy: 40, move: ["rise", 7.5, -3] }, { img: "bubble", at: "br", w: [9, 4, 14], dx: 52, dy: 58, move: ["rise", 5, -1] }],
    variants: [{ name: "Laguna", dot: "#1fb6cf" }, { name: "Perla", dot: "#ff9fc0", filter: "hue-rotate(140deg) saturate(.7) brightness(1.1)" }, { name: "Abismo", dot: "#0a2a6b", filter: "hue-rotate(28deg) brightness(.72)" }] },
  { id: "flames", aura: ["halo", "#ff6a1a"], name: "Llamas", group: "oscuras", a: "#120503", ink: "#fff0b8", font: "Impact", bg: "linear-gradient(180deg, #0b0403 20%, #4a0d02 100%)", pad: [14, 16, 66],
    layers: [{ at: "css", cls: "ember", moves: true }, { img: "flames", at: "xb", w: 300, flat: true, move: ["burn", 1.1] }],
    variants: [{ name: "Fuego", dot: "#ff7a1a" }, { name: "Azul", dot: "#2f9bff", filter: "hue-rotate(178deg)", ink: "#d6f0ff" }, { name: "Verde", dot: "#4be04b", filter: "hue-rotate(75deg)", ink: "#e6ffd0" }, { name: "Rosa", dot: "#ff4fb4", filter: "hue-rotate(-75deg)", ink: "#ffe0f3" }] },
];
/** Mixed on purpose: next to each other, never two of the same kind. */
const ORDER: ArtId[] = ["tribal", "ironheart", "encaje", "gate", "moon", "crosses", "voices", "coquette", "vampire", "stars", "volutas", "stitch", "wings", "cloud", "bluecross", "blossom", "baroque", "bear", "watch",
  "polaroid", "harlequin", "espinas", "skyfloat", "garden", "stain", "daisies", "window", "jirai", "card", "jelly", "estrellas", "bones", "lineas", "filet", "receipt", "rust", "butterfly", "sketch",
  "crimson", "stream", "campanas", "candles", "spider", "glitter", "untitled", "ruby", "ocean", "parchment", "aero", "flames"];
export const ART_BOXES: ArtBoxDef[] = (all => ORDER.map(id => all.find(b => b.id === id)!))([...FIRST, ...MORE_BOXES, ...SKY_BOXES, ...DARK_BOXES, ...INK_BOXES, ...MARCO_BOXES]);
/** A theme's side margin: its own, or less in a narrow piece (its frame shrinks too), so the words keep their place. */
export const artSide = (side: number, width: number): number => Math.max(12, Math.min(side, (width * side) / 300));
/** The size of a cell in a piece this wide: always whole pixels (the same steps as `--px` in post-tiles.css). */
export const inkPx = (width: number): number => (width < 150 ? 1 : width < 310 ? 2 : width < 470 ? 3 : 4);
export const inkSize = (n: InkName): readonly [number, number] => INK[n];
/** The cell of a cut frame: from this width on, this many px (the same steps as `--fp` in post-tiles.css). Narrower than `fit` cells, all of it shrinks evenly. */
export const MARCO_STEPS = { big: { fit: 150, at: [[0, 1], [250, 1.5], [330, 2]] }, fine: { fit: 200, at: [[0, 1], [330, 1.5], [520, 2]] }, dense: { fit: 190, at: [[0, 1], [420, 1.5]] } } as const;
export type MarcoGrow = keyof typeof MARCO_STEPS;
export const marcoPx = (grow: MarcoGrow, width: number): number => {
  const { fit, at } = MARCO_STEPS[grow];
  return width < fit ? width / fit : [...at].reverse().find(([w]) => width >= w)![1];
};
/** What a theme takes from the words in a piece this wide: at its sides, and above and below them. */
export function artTakes(b: ArtBoxDef, width: number): { x: number; y: number } {
  if (b.room) { const px = inkPx(width), [t, r, bt, l] = b.room; return { x: (l + r) * px + (b.panel ? 24 : 0) + 8, y: (t + bt) * px }; }
  if (b.marco) { const px = marcoPx(b.marco.grow, width), [t, r, bt] = b.marco.room; return { x: r * 2 * px + 4, y: (t + bt) * px }; }
  return { x: artSide(b.pad[1], width) * 2 + (b.glass || b.panel ? 26 : 4), y: b.pad[0] + b.pad[2] };
}
/** With only a picture in it: where who posted it goes (px: sides, bottom), and how much of the height is not the picture's place. */
export function photoRoom(b: ArtBoxDef, width: number): { x: number; b: number } {
  if (b.photo) return { x: b.photo[2][0], b: b.photo[2][1] };
  // What hangs from the bottom or a side keeps its place; the rest is one line at the edge.
  if (b.room) { const px = inkPx(width), [, r, bt, l] = b.room; return { x: Math.max(l > 20 ? 0 : 3, r > 20 ? 0 : 3) * px + 4, b: (bt > 20 ? 4 : 2) * px }; }
  if (b.marco) { const px = marcoPx(b.marco.grow, width), [, r, bt] = b.marco.room, mat = b.marco.mat; return mat ? { x: Math.max(r, mat[1]) * px, b: Math.round((mat[2] + 2) * px) } : { x: r * px, b: Math.round(bt * px * 0.72) }; }
  return { x: 10, b: b.pad[2] > 80 ? b.pad[2] : b.pad[2] > 50 ? Math.round(b.pad[2] * 0.7) : 4 };
}
/** Something in it moves (only then it asks for one of the few turns to be animated). */
export const artMoves = (id: string | undefined): boolean => !!artBox(id)?.layers.some(l => l.move || (l.at === "css" && l.moves)) || ["neon", "halo"].includes(artBox(id)?.aura?.[0] ?? "");
const BY = new Map(ART_BOXES.map(b => [b.id, b]));
export const artBox = (id: string | undefined): ArtBoxDef | undefined => (id ? BY.get(id as ArtId) : undefined);
export const artGroups = [{ id: "kawaii", label: "Kawaii" }, { id: "oscuras", label: "Oscuros" }, { id: "extremos", label: "Extremos" }, { id: "suaves", label: "Suaves" }, { id: "internet", label: "Compu" }, { id: "mundos", label: "Mundos" }] as const;
/** A post's look with this theme on. Besides the theme it carries its color and its ink: a screen that does not know the theme draws a plain box. */
export const artLook = (id: ArtId, av = 0): PostLook & { frame: NonNullable<PostLook["frame"]> } => {
  const b = artBox(id)!, v = b.variants[av] ?? b.variants[0];
  return { frame: { id, bg: { kind: "solid", a: v.a ?? b.a }, border: { style: "none", color: "#ffffff", w: 1 }, radius: 0, bar: "none", ink: v.ink ?? b.ink, art: id, ...(av ? { av } : {}) } };
};
