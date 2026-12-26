/**
 * Temas de las cajas (propuesta, 2026-12-26). Each one is a handful of small pictures (public/cajas, 2–37 KB each, the same
 * for everybody) placed over a background: a post only keeps which one it uses and its variant, never a picture.
 * Data only; ArtBox.tsx draws it.
 */
import type { CSSProperties } from "react";
import type { PostLook } from "./proCore";
import { MORE_BOXES, MORE_IDS } from "./artBoxesMore";
import { SKY_BOXES, SKY_IDS } from "./artBoxesSky";

const FIRST_IDS = ["angel", "blood", "vampire", "vapor", "aero", "emo", "coquette", "chrome", "sigil", "candy", "wire", "fairy", "ocean", "cosmos", "flames", "toxic", "dream", "doll"] as const;
export const ART_IDS = [...FIRST_IDS, ...MORE_IDS, ...SKY_IDS] as const;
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
  slice?: number | string; repeat?: "round" | "stretch"; out?: number;
  opacity?: number; filter?: string;
  /** On top of the panel (a pin). */
  over?: boolean;
  /** How it moves while the box is live (`abx-<name>` in post-tiles.css), seconds per turn and when it starts. */
  move?: ArtMove;
  /** Lies flat: no shadow under it. */
  flat?: boolean;
}
export type ArtMove = [name: "float" | "swing" | "sway" | "twinkle" | "spin" | "beat" | "rise" | "drift" | "wind" | "flutter" | "climb" | "burn" | "blink" | "glow" | "nudge", seconds?: number, delay?: number];
export type ArtLayer = ArtPic | ArtCss;
export interface ArtVariant { name: string; dot: string; filter?: string; ink?: string; a?: string }
export interface ArtBoxDef {
  id: ArtId; name: string; group: "kawaii" | "suaves" | "oscuras" | "extremos" | "internet" | "oficina" | "mundos";
  /** The flat color that stands for it (contrast, swatches). */
  a: string; ink: string; font: string;
  bg: string; radius?: number | string; border?: string; shadow?: string; glow?: string;
  /** Room for its ornaments: top, sides, bottom (px at 260 px wide). */
  pad: [number, number, number];
  /** The outline of the box when it is not a rectangle (`.abx__bg--<shape>`). */
  shape?: "scallop" | "zigzag" | "jag" | "rough" | "cross";
  /** The background starts this far from the edge (a frame that hangs out). */
  inset?: number;
  /** What the words sit on, and how that panel looks. */
  glass?: string; panel?: CSSProperties;
  /** Dark words over a picture: a light halo behind them. */
  halo?: boolean;
  layers: ArtLayer[];
  variants: ArtVariant[];
}
const F = "scaleX(-1)", V = "scaleY(-1)", FV = "scale(-1, -1)";
const corners = (img: string, w: ArtPic["w"]): ArtLayer[] => [{ img, at: "tl", w }, { img, at: "tr", w, flip: F }, { img, at: "bl", w, flip: V }, { img, at: "br", w, flip: FV }];
const pic = (n: string, pos = "center") => `url(/cajas/${n}.webp) ${pos} / cover`;

const FIRST: ArtBoxDef[] = [
  { id: "angel", name: "Ángel", group: "suaves", a: "#f3eef4", ink: "#6d5426", font: "Playfair Display", bg: pic("bg_nubes"), border: "1px solid #e9cf86", glow: "0 0 18px rgba(255, 236, 190, .55)", pad: [58, 20, 16],
    layers: [{ img: "filig_gold", at: "tl", w: [44, 21, 84] }, { img: "filig_gold", at: "tr", w: [44, 21, 84], flip: F },
      { img: "wing", at: "t", w: [30, 12, 46], dx: -27, dy: -10, flip: "rotate(-34deg)", move: ["sway", 3.2] }, { img: "wing", at: "t", w: [30, 12, 46], dx: 27, dy: -10, flip: "scaleX(-1) rotate(-34deg)", move: ["sway", 3.2, -1.6] }, { img: "halo", at: "t", w: [40, 15, 58], dy: -10, move: ["float", 4] }],
    variants: [{ name: "Dorado", dot: "#e9c667" }, { name: "Rosa", dot: "#f5a8c8", filter: "hue-rotate(-62deg)", ink: "#7c3357" }, { name: "Celeste", dot: "#8fbdf0", filter: "hue-rotate(165deg) saturate(.8)", ink: "#2c4a78" }, { name: "Caído", dot: "#26222c", filter: "invert(1) hue-rotate(180deg) brightness(.92)", ink: "#efe6cf", a: "#14121a" }] },
  { id: "blood", name: "Sangre", group: "oscuras", a: "#150409", ink: "#ffd8d8", font: "UnifrakturCook", bg: pic("bg_tinta"), pad: [60, 16, 14],
    layers: [{ at: "css", cls: "fall", moves: true, style: { color: "#a10d18" } }, { img: "drip_blood", at: "xt", w: 420 }],
    variants: [{ name: "Sangre", dot: "#a30b14" }, { name: "Violeta", dot: "#6a22c9", filter: "hue-rotate(-88deg) brightness(1.15)", ink: "#eadcff" }, { name: "Hielo", dot: "#2f7bd6", filter: "hue-rotate(-145deg) brightness(1.35)", ink: "#dcecff" }] },
  { id: "vampire", name: "Vampiro", group: "oscuras", a: "#4d0815", ink: "#fbe9e4", font: "UnifrakturCook", bg: pic("bg_velvet"), shadow: "inset 0 0 60px rgba(0, 0, 0, .55)", pad: [46, 24, 24],
    layers: [...corners("filig_silver", [48, 24, 96]).filter(l => l.at === "tl"), ...corners("filig_silver", [34, 15, 58]).filter(l => l.at.startsWith("b")), { img: "rose_red", at: "tr", w: [58, 26, 92], dx: -10, dy: -11 }, { img: "bat", at: "b", w: [44, 19, 74], dy: -6, move: ["flutter", 2.6] }],
    variants: [{ name: "Vino", dot: "#7a1024" }, { name: "Noche", dot: "#2a1d5c", filter: "hue-rotate(-100deg) brightness(.95)", ink: "#eae6ff" }, { name: "Ceniza", dot: "#55555e", filter: "saturate(.05)", ink: "#f3f3f5" }] },
  { id: "vapor", name: "Atardecer", group: "internet", a: "#5a1690", ink: "#ffffff", font: "Bebas Neue", bg: `linear-gradient(180deg, transparent 55%, rgba(12, 3, 48, .72)), ${pic("bg_vapor", "50% 60%")}`, border: "2px solid #7df9ff", glow: "0 0 0 2px #ff4fd8, 0 0 18px rgba(255, 79, 216, .5)", pad: [16, 16, 46],
    layers: [{ img: "heart_chrome", at: "br", w: [38, 17, 64], dx: -7, dy: -8, flip: "rotate(-10deg)", move: ["float", 4.4] }],
    variants: [{ name: "Atardecer", dot: "#ff4fa3" }, { name: "Medianoche", dot: "#4a5cff", filter: "hue-rotate(-58deg)" }, { name: "Menta", dot: "#2fd6a8", filter: "hue-rotate(-150deg)" }] },
  { id: "aero", name: "Burbujas", group: "internet", a: "#e6f6ff", ink: "#0b3f6b", font: "Quicksand", bg: pic("bg_aero", "50% 70%"), radius: 18, border: "2px solid rgba(255, 255, 255, .85)", glow: "0 2px 14px rgba(40, 160, 255, .45)", pad: [12, 12, 12], glass: "linear-gradient(180deg, rgba(255,255,255,.88), rgba(255,255,255,.62) 48%, rgba(255,255,255,.5) 49%, rgba(255,255,255,.74))",
    layers: [{ img: "bubble", at: "tr", w: [30, 15, 54], dx: -7, dy: -8, move: ["float", 5] }, { img: "bubble", at: "bl", w: [18, 8, 28], dx: -5, dy: 26, move: ["rise", 6] }, { img: "bubble", at: "br", w: [11, 4, 16], dx: 4, dy: 34, move: ["rise", 4.6, -2] }],
    variants: [{ name: "Cielo", dot: "#35a8f0" }, { name: "Rosa", dot: "#ff8ac4", filter: "hue-rotate(118deg)", ink: "#6b1450" }, { name: "Durazno", dot: "#ffb03a", filter: "hue-rotate(-168deg) saturate(1.1)", ink: "#6b3208" }] },
  { id: "emo", name: "Tachas", group: "oscuras", a: "#0d0b0e", ink: "#ff5fa2", font: "Impact", bg: "repeating-linear-gradient(135deg, #0d0b0e 0 26px, #1f0d18 26px 52px)", pad: [34, 30, 26],
    layers: [{ img: "studs", at: "frame", w: 18, slice: 36, repeat: "round" }, { img: "heart_broken", at: "tr", w: [42, 18, 70], dx: -8, dy: -10, flip: "rotate(12deg)", move: ["beat", 1.5] }],
    variants: [{ name: "Rosa", dot: "#ff2d7a" }, { name: "Violeta", dot: "#9b4dff", filter: "hue-rotate(-60deg)", ink: "#c79bff" }, { name: "Rojo", dot: "#ff2a2a", filter: "hue-rotate(35deg)", ink: "#ff6a5f" }, { name: "Verde", dot: "#4dff5b", filter: "hue-rotate(145deg)", ink: "#7dff8a" }] },
  { id: "coquette", name: "Moñito", group: "kawaii", a: "#f9aac8", ink: "#6d1238", font: "Dancing Script", bg: pic("bg_satin"), radius: 6, pad: [54, 24, 22],
    layers: [{ img: "pearls", at: "frame", w: 11, slice: 32, repeat: "round" }, { img: "bow_pink", at: "t", w: [82, 36, 134], dy: -12, move: ["swing", 3.6] }],
    variants: [{ name: "Rosa", dot: "#ff9cc6" }, { name: "Lila", dot: "#c3a2ff", filter: "hue-rotate(-70deg)", ink: "#3d1d7a" }, { name: "Cereza", dot: "#c4163c", filter: "saturate(2.3) brightness(.68) hue-rotate(14deg)", ink: "#fff0f3", a: "#a3203f" }] },
  { id: "chrome", name: "Cromo", group: "internet", a: "#dfe0f0", ink: "#1b1646", font: "Bebas Neue", bg: pic("bg_liquido"), radius: 14, pad: [24, 24, 20], glass: "rgba(255, 255, 255, .52)",
    layers: [{ img: "frame_chrome", at: "frame", w: 30, slice: 96, repeat: "stretch", out: 5 }, { img: "star_chrome", at: "tr", w: [36, 17, 66], dx: -8, dy: -10, move: ["twinkle", 3] }, { img: "star_chrome", at: "bl", w: [20, 9, 34], dx: -4, dy: -6, move: ["twinkle", 3, -1.4] }],
    variants: [{ name: "Líquido", dot: "#b9a7ff" }, { name: "Oro", dot: "#e2b43c", filter: "grayscale(1) sepia(1) saturate(2.6) hue-rotate(-8deg)", ink: "#3b2500" }, { name: "Acero", dot: "#9aa0ad", filter: "grayscale(1)", ink: "#15161a" }] },
  { id: "sigil", name: "Sigilo", group: "oscuras", a: "#08080a", ink: "#eef0f6", font: "Space Mono", bg: "radial-gradient(120% 90% at 50% 0%, #1c1d24, #08080a 70%)", border: "1px solid #34363f", pad: [50, 30, 16],
    layers: [{ at: "css", cls: "halo", moves: true }, { img: "sigil", at: "tl", w: [84, 40, 140], dx: -7, dy: -7 }, { img: "sigil", at: "tr", w: [84, 40, 140], dx: -7, dy: -7, flip: F }],
    variants: [{ name: "Plata", dot: "#d7dae4" }, { name: "Rubí", dot: "#e0142f", filter: "brightness(.62) sepia(1) saturate(9) hue-rotate(-56deg)", ink: "#ffd9dc" }, { name: "Ácido", dot: "#b6ff1f", filter: "sepia(1) saturate(6) hue-rotate(28deg)", ink: "#eaffb8" }] },
  { id: "candy", name: "Dulce", group: "kawaii", a: "#fff3f8", ink: "#c02a72", font: "Pacifico", bg: "repeating-linear-gradient(90deg, #fff6fa 0 18px, #ffe0ee 18px 36px)", radius: 20, border: "3px solid #ff9ecb", pad: [66, 16, 14],
    layers: [{ img: "drip_candy", at: "xt", w: 440 }, { img: "heart_pink", at: "tr", w: [40, 18, 66], dx: -9, dy: -11, flip: "rotate(14deg)", move: ["beat", 2] }],
    variants: [{ name: "Frutilla", dot: "#ff8fc4" }, { name: "Uva", dot: "#b48cff", filter: "hue-rotate(-68deg)", ink: "#5a2ab8" }, { name: "Menta", dot: "#7fe0c3", filter: "hue-rotate(-175deg)", ink: "#0f6b58" }] },
  { id: "wire", name: "Alambre", group: "oscuras", a: "#26262a", ink: "#f0f0f2", font: "Courier New", bg: pic("bg_metal"), border: "1px solid #4b4b52", shadow: "inset 0 0 50px rgba(0, 0, 0, .6)", pad: [36, 16, 32],
    layers: [{ img: "wire", at: "xt", w: 260, dy: -4 }, { img: "wire", at: "xb", w: 260, dy: -4, flip: F }, { img: "rose_red", at: "tr", w: [44, 19, 74], dx: -3, dy: -9, flip: "rotate(16deg)", filter: "saturate(.75) brightness(.9)" }],
    variants: [{ name: "Óxido", dot: "#8a4a22" }, { name: "Acero", dot: "#8d9099", filter: "grayscale(1)" }, { name: "Sangre", dot: "#8f1220", filter: "sepia(.9) saturate(4) hue-rotate(-48deg) brightness(.8)", ink: "#ffe3e3" }] },
  { id: "fairy", name: "Bosque", group: "mundos", a: "#1f4a2c", ink: "#f4ffd9", font: "Great Vibes", bg: pic("bg_bosque"), radius: 14, border: "2px solid #6d8f3c", pad: [16, 16, 62],
    layers: [{ at: "css", cls: "fly", moves: true }, { img: "shroom", at: "br", w: [96, 36, 140], dx: -4, dy: -5 }],
    variants: [{ name: "Bosque", dot: "#4d8a3a" }, { name: "Mágico", dot: "#8c5cff", filter: "hue-rotate(150deg)", ink: "#f3e8ff" }, { name: "Otoño", dot: "#d6802b", filter: "hue-rotate(-62deg) saturate(1.1)", ink: "#fff1d6" }] },
  { id: "ocean", name: "Sirena", group: "mundos", a: "#0a6f9e", ink: "#f2ffff", font: "Quicksand", bg: pic("bg_agua"), radius: 18, border: "2px solid #a8f3ff", shadow: "inset 0 0 40px rgba(0, 40, 90, .45)", pad: [30, 18, 14],
    layers: [{ img: "shell", at: "tr", w: [46, 19, 84], dx: -9, dy: -11, flip: "rotate(10deg)" }, { img: "bubble", at: "bl", w: [16, 8, 26], dx: 6, dy: 46, move: ["rise", 6] }, { img: "bubble", at: "br", w: [24, 10, 36], dx: 16, dy: 40, move: ["rise", 7.5, -3] }, { img: "bubble", at: "br", w: [9, 4, 14], dx: 52, dy: 58, move: ["rise", 5, -1] }],
    variants: [{ name: "Laguna", dot: "#1fb6cf" }, { name: "Perla", dot: "#ff9fc0", filter: "hue-rotate(140deg) saturate(.7) brightness(1.1)" }, { name: "Abismo", dot: "#0a2a6b", filter: "hue-rotate(28deg) brightness(.72)" }] },
  { id: "cosmos", name: "Cosmos", group: "mundos", a: "#1d0b45", ink: "#ffffff", font: "Space Mono", bg: pic("bg_cosmos"), border: "1px solid #6f4bd8", glow: "0 0 18px rgba(140, 80, 255, .4)", pad: [20, 16, 12],
    layers: [{ at: "css", cls: "stars", moves: true }, { img: "planet", at: "tr", w: [78, 37, 146], dx: -12, dy: -14, move: ["float", 6] }],
    variants: [{ name: "Nebulosa", dot: "#a23bff" }, { name: "Aurora", dot: "#23d6a0", filter: "hue-rotate(-120deg)" }, { name: "Marte", dot: "#ff6a3b", filter: "hue-rotate(72deg)" }] },
  { id: "flames", name: "Llamas", group: "oscuras", a: "#120503", ink: "#fff0b8", font: "Impact", bg: "linear-gradient(180deg, #0b0403 20%, #4a0d02 100%)", pad: [14, 16, 66],
    layers: [{ at: "css", cls: "ember", moves: true }, { img: "flames", at: "xb", w: 300, flat: true, move: ["burn", 1.1] }],
    variants: [{ name: "Fuego", dot: "#ff7a1a" }, { name: "Azul", dot: "#2f9bff", filter: "hue-rotate(178deg)", ink: "#d6f0ff" }, { name: "Verde", dot: "#4be04b", filter: "hue-rotate(75deg)", ink: "#e6ffd0" }, { name: "Rosa", dot: "#ff4fb4", filter: "hue-rotate(-75deg)", ink: "#ffe0f3" }] },
  { id: "toxic", name: "Tóxico", group: "extremos", a: "#0b1206", ink: "#d8ff9a", font: "Space Mono", bg: "radial-gradient(#25401a 1.2px, transparent 1.6px) 0 0 / 12px 12px, #0b1206", border: "2px solid #3f8a16", glow: "0 0 16px rgba(93, 255, 26, .35)", pad: [66, 16, 12],
    layers: [{ at: "css", cls: "fall", moves: true, style: { color: "#6fe01e" } }, { img: "drip_slime", at: "xt", w: 420 }],
    variants: [{ name: "Pantano", dot: "#7a9a3a", filter: "hue-rotate(-28deg) saturate(.5) brightness(.8)", ink: "#dfe8b8" }, { name: "Petróleo", dot: "#1f4a4a", filter: "hue-rotate(70deg) saturate(.35) brightness(.6)", ink: "#cfe4e2" }, { name: "Radiactivo", dot: "#5dff1a" }] },
  { id: "dream", name: "Ensueño", group: "suaves", a: "#a9cdf6", ink: "#1f2f6b", font: "Quicksand", bg: pic("bg_sueno"), radius: 16, border: "3px solid #ffffff", glow: "0 0 18px rgba(190, 210, 255, .5)", pad: [20, 18, 30], glass: "rgba(255, 255, 255, .5)", panel: { boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, .8), 0 7px 16px rgba(40, 60, 140, .32)" },
    layers: [{ img: "heart_chrome", at: "tr", w: [36, 17, 66], dx: -8, dy: -11, flip: "rotate(12deg)", move: ["float", 4.6] }, { img: "cloud", at: "bl", w: [64, 30, 120], dx: -12, dy: -7, over: true, move: ["drift", 9] }],
    variants: [{ name: "Cielo", dot: "#7cb4f5" }, { name: "Atardecer", dot: "#ffab7a", filter: "hue-rotate(155deg) saturate(1.2)", ink: "#6b2a12" }, { name: "Lila", dot: "#bd9bff", filter: "hue-rotate(48deg)", ink: "#3a1c7a" }] },
  { id: "doll", name: "Muñeca", group: "kawaii", a: "#ff2f9a", ink: "#ffffff", font: "Pacifico", bg: "radial-gradient(90% 70% at 20% 0%, #ff8fcb, transparent 60%), linear-gradient(160deg, #ff4fae, #e0127e)", radius: 10, pad: [62, 16, 14],
    layers: [{ img: "drip_chrome", at: "xt", w: 420 }, { img: "bow_black", at: "t", w: [70, 30, 110], dy: -13, move: ["swing", 3.8] }],
    variants: [{ name: "Rosa seco", dot: "#c9688f", filter: "saturate(.5) brightness(.95)" }, { name: "Fucsia", dot: "#ff2f9a" }, { name: "Violeta", dot: "#8a3bff", filter: "hue-rotate(-58deg)" }, { name: "Turquesa", dot: "#18c7d4", filter: "hue-rotate(-145deg)" }] },
];
/** Mixed on purpose: next to each other, never two of the same kind. */
const ORDER: ArtId[] = ["cloud", "vampire", "daisies", "untitled", "bear", "moon", "polaroid", "blood", "skyfloat", "candles", "coquette", "console", "jelly", "file", "butterfly", "bones", "glitter", "leopard", "aero", "gore", "discman", "jirai", "rain", "heaven",
  "wave", "teeth", "lace", "chrome", "receipt", "holywar", "decora", "swarm", "cosmos", "stream", "exec", "sigil", "plush", "page", "angel", "parchment", "eyes", "desk", "blessed", "cork", "emo", "ocean", "yami", "ward", "vapor", "cow", "chains", "candy", "door", "spider",
  "fairy", "porcelain", "dream", "corp", "error", "disco", "wire", "doll", "flames", "toxic"];
export const ART_BOXES: ArtBoxDef[] = (all => ORDER.map(id => all.find(b => b.id === id)!))([...FIRST, ...MORE_BOXES, ...SKY_BOXES]);
/** Something in it moves (only then it asks for one of the few turns to be animated). */
export const artMoves = (id: string | undefined): boolean => !!artBox(id)?.layers.some(l => l.move || (l.at === "css" && l.moves));
const BY = new Map(ART_BOXES.map(b => [b.id, b]));
export const artBox = (id: string | undefined): ArtBoxDef | undefined => (id ? BY.get(id as ArtId) : undefined);
export const artGroups = [{ id: "kawaii", label: "Kawaii" }, { id: "oscuras", label: "Oscuros" }, { id: "extremos", label: "Extremos" }, { id: "suaves", label: "Suaves" }, { id: "internet", label: "Compu" }, { id: "oficina", label: "Oficina" }, { id: "mundos", label: "Mundos" }] as const;
/** A post's look with this theme on. Besides the theme it carries its color and its ink: a screen that does not know the theme draws a plain box. */
export const artLook = (id: ArtId, av = 0): PostLook & { frame: NonNullable<PostLook["frame"]> } => {
  const b = artBox(id)!, v = b.variants[av] ?? b.variants[0];
  return { frame: { id, bg: { kind: "solid", a: v.a ?? b.a }, border: { style: "none", color: "#ffffff", w: 1 }, radius: 0, bar: "none", ink: v.ink ?? b.ink, art: id, ...(av ? { av } : {}) } };
};
