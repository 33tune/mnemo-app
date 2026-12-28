/**
 * Temas oscuros (2026-12-26): whole frames instead of loose stickers. The pictures start from references the user gave (skeleton, bat wings,
 * filigree, iron vines, lace, rosaries…), cut out, mirrored, recolored and turned into pixel art; nothing signed or branded was used.
 * A frame's corners keep their shape, its top stretches and its sides repeat, so it holds at any size.
 */
import type { ArtBoxDef } from "./artBoxes";

/** The new ones. The rest of this file are themes that already existed (same id, so a post that wears one gets the better drawing). */
export const DARK_IDS = ["crimson", "ruby", "baroque"] as const;
const GREY = "grayscale(1)", pic = (n: string, pos = "center") => `url(/temas/${n}.webp) ${pos} / cover`;

export const DARK_BOXES: ArtBoxDef[] = [
  { id: "bones", name: "Huesos", group: "oscuras", a: "#2a0906", ink: "#f3e3c4", font: "UnifrakturCook", bg: pic("bg_oxido"), shadow: "inset 0 0 40px rgba(0, 0, 0, .75)", pad: [68, 34, 66], marco: { grow: "big", room: [45, 14, 44], bg: 6 },
    layers: [{ at: "marco", img: "bones", cut: [45, 58, 45], orn: [45, 58, 45] }],
    variants: [{ name: "Óxido", dot: "#6a180c" }, { name: "Cripta", dot: "#4a5a4c", filter: "hue-rotate(100deg) saturate(.4)", ink: "#e6ecdc" }, { name: "Ceniza", dot: "#77757a", filter: GREY, ink: "#eeecea" }] },
  { id: "spider", name: "Telaraña", group: "oscuras", a: "#26242c", ink: "#eceaf0", font: "UnifrakturCook", bg: "radial-gradient(90% 90% at 50% 45%, #5b5766, #2b2832 60%, #17151b)", pad: [66, 38, 44], marco: { grow: "fine", room: [42, 24, 30], bg: 11 },
    layers: [{ at: "marco", img: "bat", cut: [57, 57, 40], orn: [57, 57, 40], one: [158, 44] }, { img: "spider", at: "b", w: [24, 10, 42], dy: -8, move: ["climb", 5] }],
    variants: [{ name: "Ceniza", dot: "#5b5766" }, { name: "Vino", dot: "#7c1c30", filter: "sepia(1) saturate(3) hue-rotate(-58deg) brightness(.8)", ink: "#ffe0e0" }, { name: "Nieve", dot: "#e6e6ea", filter: "invert(1)", ink: "#17161a", a: "#d8d8de" }] },
  { id: "vampire", aura: ["halo", "#c0142e"], name: "Vampiro", group: "oscuras", a: "#4d0815", ink: "#fbe9e4", font: "UnifrakturCook", bg: pic("bg_velvet"), radius: 16, shadow: "inset 0 0 50px rgba(0, 0, 0, .6)", pad: [68, 36, 48], marco: { grow: "fine", room: [44, 34, 34], bg: 9 },
    layers: [{ at: "marco", img: "iron", cut: [56, 89, 56], orn: [46, 80, 46] }, { img: "rosebud", at: "t", w: [58, 23, 96], dy: -20 }],
    variants: [{ name: "Vino", dot: "#7a1024" }, { name: "Noche", dot: "#2a1d5c", filter: "hue-rotate(-100deg) brightness(.95)", ink: "#eae6ff" }, { name: "Ceniza", dot: "#55555e", filter: "saturate(.05)", ink: "#f3f3f5" }] },
  { id: "crimson", aura: ["halo", "#e0202c"], name: "Carmesí", group: "oscuras", a: "#12040a", ink: "#ffdcd6", font: "Playfair Display", bg: "radial-gradient(80% 80% at 50% 50%, #3a0710, #150306 70%, #060102)", pad: [48, 36, 44], marco: { grow: "dense", room: [36, 30, 32], bg: 8 },
    layers: [{ at: "marco", img: "crimson", cut: [75, 78, 75], orn: [32, 32, 32] }],
    variants: [{ name: "Rubí", dot: "#b3121c" }, { name: "Violeta", dot: "#6a35c9", filter: "hue-rotate(-95deg) brightness(1.25)", ink: "#eadfff" }, { name: "Oro", dot: "#c79a45", filter: "brightness(1.9) sepia(1) saturate(2.4) hue-rotate(-6deg)", ink: "#ffedc4" }, { name: "Plata", dot: "#b9bac2", filter: "grayscale(1) brightness(3)", ink: "#f1f1f5" }] },
  { id: "ruby", name: "Rubíes", group: "suaves", a: "#f3e4dd", ink: "#5a0d18", font: "Great Vibes", bg: pic("bg_papel"), radius: 14, shadow: "inset 0 0 34px rgba(150, 60, 50, .3)", pad: [36, 30, 32], marco: { grow: "fine", room: [18, 15, 14], bg: 5 },
    layers: [{ at: "marco", img: "ruby", cut: [57, 57, 57], orn: [14, 14, 14] }],
    variants: [{ name: "Rubí", dot: "#b3121c" }, { name: "Zafiro", dot: "#2f4fb0", filter: "hue-rotate(215deg) saturate(.9)", ink: "#16245c" }, { name: "Azabache", dot: "#2a282c", filter: GREY, ink: "#1b191d" }] },
  { id: "baroque", name: "Espejo", group: "oscuras", a: "#0b0b0e", ink: "#eeedf2", font: "Playfair Display", bg: "radial-gradient(70% 60% at 50% 40%, #2b2a31, #0b0b0e 75%)", pad: [44, 50, 40], marco: { grow: "fine", room: [28, 36, 26], bg: 7 },
    layers: [{ at: "marco", img: "baroque", cut: [57, 76, 57], orn: [24, 40, 24] }],
    variants: [{ name: "Plata", dot: "#c9c9d2" }, { name: "Oro", dot: "#d2a24a", filter: "sepia(1) saturate(2.4) hue-rotate(-8deg)", ink: "#ffeec8" }, { name: "Marfil", dot: "#efeae0", filter: "invert(1) sepia(.35)", ink: "#26211a", a: "#efe9dc" }] },
];
