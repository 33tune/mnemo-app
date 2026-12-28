/** Temas, segunda tanda (2026-12-26): kawaii, extremas y «computadora vieja». Same data as artBoxes.ts; here only for size. */
import type { ArtBoxDef } from "./artBoxes";

const F = "scaleX(-1)", V = "scaleY(-1)", FV = "scale(-1, -1)";
const pic = (n: string, pos = "center") => `url(/temas/${n}.webp) ${pos} / cover`;
const GREY = "grayscale(1)";

export const MORE_IDS = ["bear", "stream", "jirai", "spider", "receipt", "parchment", "untitled", "bones"] as const;

export const MORE_BOXES: ArtBoxDef[] = [
  // ── Kawaii ──
  { id: "bear", name: "Osita", group: "kawaii", a: "#ffe6ee", ink: "#8a3a5a", font: "Quicksand", bg: "radial-gradient(circle, #ffffff 3px, transparent 3.6px) 0 0 / 22px 22px, radial-gradient(circle, #ffffff 3px, transparent 3.6px) 11px 11px / 22px 22px, #ffdce7", shape: "scallop", pad: [84, 24, 20],
    layers: [{ img: "bear", at: "t", w: [88, 36, 114], dy: -13, move: ["nudge", 4] }, { img: "berry", at: "tr", w: [32, 14, 50], dx: -5, dy: 10, flip: "rotate(12deg)", move: ["swing", 3] }],
    variants: [{ name: "Frutilla", dot: "#ffc4d6" }, { name: "Vainilla", dot: "#f0dcae", filter: "hue-rotate(58deg) saturate(.75)", ink: "#6b4a1e" }, { name: "Cielo", dot: "#bcd6ee", filter: "hue-rotate(-135deg) saturate(.8)", ink: "#2f4f78" }] },
  { id: "stream", aura: ["neon", "#c79bff"], photo: ["33px 12px 13px", 0, [12, 12]], name: "En vivo", group: "kawaii", a: "#e9c8ee", ink: "#5a2a86", font: "Space Mono", bg: pic("bg_stream"), border: "1px solid #6d4aa8", pad: [48, 24, 22], panel: { background: "transparent", boxShadow: "none", padding: "2px 4px 0" },
    layers: [{ at: "css", cls: "win win--pink win--back" }, { at: "css", cls: "win win--pink" }, { img: "cursor", at: "br", w: [24, 11, 40], dx: 2, dy: -7, move: ["nudge", 3] }, { img: "heart_pink", at: "tl", w: [24, 11, 38], dx: -7, dy: 30, flip: "rotate(-16deg)", move: ["beat", 1.6] }],
    variants: [{ name: "Madrugada", dot: "#c79bff" }, { name: "Menta", dot: "#a8d8c8", filter: "hue-rotate(-130deg) saturate(.6)", ink: "#1f5a52" }, { name: "Gris", dot: "#b9b4c4", filter: "saturate(.12)", ink: "#35303f" }] },
  { id: "jirai", name: "Candado", group: "kawaii", a: "#e3b3c3", ink: "#2c0f1b", font: "Playfair Display", bg: "repeating-linear-gradient(90deg, rgba(40, 14, 26, .16) 0 2px, transparent 2px 9px, rgba(40, 14, 26, .10) 9px 16px, transparent 16px 30px), repeating-linear-gradient(0deg, rgba(40, 14, 26, .16) 0 2px, transparent 2px 9px, rgba(40, 14, 26, .10) 9px 16px, transparent 16px 30px), #e7b9c8", border: "2px solid #1a0d14", pad: [58, 18, 14],
    layers: [{ img: "lace_black", at: "xt", w: 330 }, { img: "bow_black", at: "t", w: [64, 26, 92], dy: -14 }, { img: "lock_heart", at: "tr", w: [32, 14, 52], dx: -6, dy: 12, flip: "rotate(10deg)", move: ["swing", 2.8] }],
    variants: [{ name: "Rosa viejo", dot: "#e3b3c3" }, { name: "Blanco", dot: "#ececf0", filter: GREY + " brightness(1.12)", ink: "#17151a" }, { name: "Lavanda", dot: "#c3b6dc", filter: "hue-rotate(-75deg)", ink: "#21143c" }] },
  // ── Extremos ──
  // ── Oscuros ──
  { id: "receipt", name: "Recibo", group: "mundos", a: "#f6f5f0", ink: "#1d1d20", font: "Space Mono", bg: "linear-gradient(180deg, rgba(0, 0, 0, .05), transparent 14px calc(100% - 14px), rgba(0, 0, 0, .06)), #f7f6f1", shape: "zigzag", pad: [26, 18, 50],
    layers: [{ at: "css", cls: "barcode" }],
    variants: [{ name: "Térmico", dot: "#f3f2ec" }, { name: "Amarillo", dot: "#ecd98e", filter: "sepia(1) saturate(1.7) hue-rotate(6deg)", ink: "#3a2c0a" }, { name: "Carbónico", dot: "#a9bfd6", filter: "sepia(1) hue-rotate(175deg) saturate(1.2)", ink: "#13304e" }] },
  // ── Mundos ──
  { id: "parchment", name: "Pergamino", group: "mundos", a: "#e3c890", ink: "#38200c", font: "UnifrakturCook", bg: pic("bg_pergamino"), shape: "rough", shadow: "inset 0 0 26px rgba(70, 36, 8, .55)", pad: [42, 22, 34],
    layers: [{ img: "sword", at: "t", w: [150, 72, 260], dy: -8 }, { img: "seal", at: "b", w: [34, 13, 48], dy: -3 }],
    variants: [{ name: "Antiguo", dot: "#d6b478" }, { name: "Ceniza", dot: "#b9b6ac", filter: "saturate(.2)", ink: "#25231f" }, { name: "Bosque", dot: "#a7b184", filter: "hue-rotate(38deg) saturate(.6)", ink: "#1f2a10" }] },
  // ── Compu ──
  { id: "untitled", aura: ["hard", "#8d8d94"], photo: ["37px 17px 18px", 0, [17, 16]], name: "Sin título", group: "internet", a: "#c6c6c8", ink: "#101013", font: "Courier New", bg: pic("bg_cd"), pad: [48, 28, 26], glass: "#c9c9cb", panel: { borderRadius: 0, boxShadow: "inset 1px 1px 0 #fff, inset -1px -1px 0 #55565c, 1px 1px 0 #111", padding: "9px 10px 2px" },
    layers: [{ at: "css", cls: "win win--back" }, { at: "css", cls: "win win--chip" }],
    variants: [{ name: "Gris", dot: "#bdbdc0" }, { name: "Blanco y negro", dot: "#6d6d72", filter: GREY }, { name: "Verde azulado", dot: "#5f8f8f", filter: "sepia(.5) hue-rotate(125deg) saturate(1.1)" }] },
];
