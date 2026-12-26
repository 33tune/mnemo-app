/**
 * Temas oscuros (2026-12-26): whole frames instead of loose stickers. The pictures start from references the user gave (skeleton, bat wings,
 * filigree, iron vines, lace, rosaries…), cut out, mirrored, recolored and turned into pixel art; nothing signed or branded was used.
 * A frame's corners keep their shape, its top stretches and its sides repeat, so it holds at any size.
 */
import type { ArtBoxDef } from "./artBoxes";

/** The new ones. The rest of this file are themes that already existed (same id, so a post that wears one gets the better drawing). */
export const DARK_IDS = ["crimson", "ruby", "baroque", "relic", "bio", "grave", "hud"] as const;
const GREY = "grayscale(1)", pic = (n: string, pos = "center") => `url(/temas/${n}.webp) ${pos} / cover`;

export const DARK_BOXES: ArtBoxDef[] = [
  { id: "bones", name: "Huesos", group: "oscuras", a: "#2a0906", ink: "#f3e3c4", font: "UnifrakturCook", bg: pic("bg_oxido"), inset: 9, shadow: "inset 0 0 40px rgba(0, 0, 0, .75)", pad: [68, 34, 66],
    layers: [{ img: "fr_bones", at: "frame", w: [37, 23, 120], h: [37, 23.4, 122], slice: "135 132", repeat: "stretch round", out: 5 }],
    variants: [{ name: "Óxido", dot: "#6a180c" }, { name: "Cripta", dot: "#4a5a4c", filter: "hue-rotate(100deg) saturate(.4)", ink: "#e6ecdc" }, { name: "Ceniza", dot: "#77757a", filter: GREY, ink: "#eeecea" }] },
  { id: "spider", name: "Telaraña", group: "oscuras", a: "#26242c", ink: "#eceaf0", font: "UnifrakturCook", bg: "radial-gradient(90% 90% at 50% 45%, #5b5766, #2b2832 60%, #17151b)", inset: 12, pad: [66, 38, 44],
    layers: [{ img: "fr_bat", at: "frame", w: [25, 15.8, 82], h: [32, 19.8, 103], hb: [27, 16.7, 87], slice: "132 105 111 105", repeat: "stretch round", out: 6 }, { img: "spider", at: "b", w: [24, 10, 42], dy: -8, move: ["climb", 5] }],
    variants: [{ name: "Ceniza", dot: "#5b5766" }, { name: "Vino", dot: "#7c1c30", filter: "sepia(1) saturate(3) hue-rotate(-58deg) brightness(.8)", ink: "#ffe0e0" }, { name: "Nieve", dot: "#e6e6ea", filter: "invert(1)", ink: "#17161a", a: "#d8d8de" }] },
  { id: "vampire", name: "Vampiro", group: "oscuras", a: "#4d0815", ink: "#fbe9e4", font: "UnifrakturCook", bg: pic("bg_velvet"), inset: 7, radius: 16, shadow: "inset 0 0 50px rgba(0, 0, 0, .6)", pad: [68, 36, 48],
    layers: [{ img: "fr_iron", at: "frame", w: [58, 36.4, 180], h: [40, 24.8, 122], slice: "177 258", repeat: "stretch round", out: 3 }, { img: "rosebud", at: "t", w: [58, 23, 96], dy: -20 }],
    variants: [{ name: "Vino", dot: "#7a1024" }, { name: "Noche", dot: "#2a1d5c", filter: "hue-rotate(-100deg) brightness(.95)", ink: "#eae6ff" }, { name: "Ceniza", dot: "#55555e", filter: "saturate(.05)", ink: "#f3f3f5" }] },
  { id: "crimson", name: "Carmesí", group: "oscuras", a: "#12040a", ink: "#ffdcd6", font: "Playfair Display", bg: "radial-gradient(80% 80% at 50% 50%, #3a0710, #150306 70%, #060102)", inset: 5, pad: [48, 36, 44],
    layers: [{ img: "fr_crimson", at: "frame", w: [41, 25.5, 124], h: [39, 24.5, 120], slice: "225 234", out: 3 }],
    variants: [{ name: "Rubí", dot: "#b3121c" }, { name: "Violeta", dot: "#6a35c9", filter: "hue-rotate(-95deg) brightness(1.25)", ink: "#eadfff" }, { name: "Oro", dot: "#c79a45", filter: "brightness(1.9) sepia(1) saturate(2.4) hue-rotate(-6deg)", ink: "#ffedc4" }, { name: "Plata", dot: "#b9bac2", filter: "grayscale(1) brightness(3)", ink: "#f1f1f5" }] },
  { id: "ruby", name: "Rubíes", group: "suaves", a: "#f3e4dd", ink: "#5a0d18", font: "Great Vibes", bg: pic("bg_papel"), inset: 6, radius: 14, shadow: "inset 0 0 34px rgba(150, 60, 50, .3)", pad: [36, 30, 32],
    layers: [{ img: "fr_ruby", at: "frame", w: [48, 30, 140], slice: "204", out: 3 }],
    variants: [{ name: "Rubí", dot: "#b3121c" }, { name: "Zafiro", dot: "#2f4fb0", filter: "hue-rotate(215deg) saturate(.9)", ink: "#16245c" }, { name: "Azabache", dot: "#2a282c", filter: GREY, ink: "#1b191d" }] },
  { id: "baroque", name: "Espejo", group: "oscuras", a: "#0b0b0e", ink: "#eeedf2", font: "Playfair Display", bg: "radial-gradient(70% 60% at 50% 40%, #2b2a31, #0b0b0e 75%)", inset: 3, pad: [44, 50, 40],
    layers: [{ img: "fr_baroque", at: "frame", w: [54, 34, 160], h: [21, 13.2, 62], slice: "87 225", repeat: "stretch round", out: 2 }],
    variants: [{ name: "Plata", dot: "#c9c9d2" }, { name: "Oro", dot: "#d2a24a", filter: "sepia(1) saturate(2.4) hue-rotate(-8deg)", ink: "#ffeec8" }, { name: "Marfil", dot: "#efeae0", filter: "invert(1) sepia(.35)", ink: "#26211a", a: "#efe9dc" }] },
  { id: "relic", name: "Reliquia", group: "oscuras", a: "#aab4cf", ink: "#191a26", font: "Playfair Display", bg: pic("bg_escarcha"), pad: [48, 40, 40], glass: "rgba(232, 237, 249, .8)", panel: { borderRadius: 0, boxShadow: "0 0 14px 12px rgba(232, 237, 249, .8)" },
    layers: [{ img: "fr_relic", at: "frame", w: [17, 10.6, 52], h: [15, 9.5, 47], slice: "48 54", repeat: "stretch round" }, { img: "statue", at: "tr", w: [48, 19, 82], dx: 2, dy: -14, over: true, flip: "rotate(5deg)" }],
    variants: [{ name: "Escarcha", dot: "#aebbdc" }, { name: "Rosa", dot: "#dfa9bd", filter: "hue-rotate(120deg) saturate(.9)", ink: "#3a1524" }, { name: "Bronce", dot: "#b98f5a", filter: "sepia(1) saturate(1.5)", ink: "#2c1c08" }] },
  { id: "bio", name: "Metal vivo", group: "extremos", a: "#14131c", ink: "#f1eff8", font: "Space Mono", bg: `radial-gradient(60% 60% at 50% 50%, rgba(9, 8, 16, .86), rgba(9, 8, 16, .3)), ${pic("bg_noche")}`, pad: [54, 61, 52],
    layers: [{ img: "fr_bio", at: "frame", w: [38, 24, 120], h: [26, 16, 78], slice: "105 162" }],
    variants: [{ name: "Cromo", dot: "#a9abb8" }, { name: "Óxido", dot: "#9a5a34", filter: "sepia(.9) saturate(1.7) hue-rotate(-14deg)", ink: "#ffe9d6" }, { name: "Petróleo", dot: "#2f6f78", filter: "sepia(.7) hue-rotate(140deg) saturate(1.5)", ink: "#dff5f6" }] },
  { id: "sigil", name: "Sigilo", group: "oscuras", a: "#1c2126", ink: "#f0f2f7", font: "Space Mono", bg: `linear-gradient(rgba(8, 9, 13, .25), rgba(8, 9, 13, .72)), ${pic("bg_bloques")}`, pad: [96, 34, 18],
    layers: [{ img: "thorns", at: "tl", w: [180, 78, 460], dx: -9, dy: -12, move: ["glow", 5] }],
    variants: [{ name: "Plata", dot: "#d7dae4" }, { name: "Rubí", dot: "#e0142f", filter: "sepia(1) saturate(5) hue-rotate(-52deg) brightness(.72)", ink: "#ffd9dc" }, { name: "Día", dot: "#e9ebef", filter: "invert(1)", ink: "#101216", a: "#d9dbe0" }] },
  { id: "chains", name: "Rosarios", group: "oscuras", a: "#17171a", ink: "#eeeef3", font: "Playfair Display", bg: "radial-gradient(80% 70% at 50% 0%, #3b3a44, #17161b 75%)", border: "1px solid #45444e", pad: [146, 18, 16],
    layers: [{ img: "rosary", at: "xt", w: 154, h: 160, filter: "invert(1)", opacity: 0.88, flat: true }],
    variants: [{ name: "Plata", dot: "#8b8f9c" }, { name: "Bronce", dot: "#8a6238", filter: "sepia(1) saturate(1.7) hue-rotate(-10deg)", ink: "#f4e2c6" }, { name: "Fotocopia", dot: "#ededf0", filter: "invert(1)", ink: "#17161a", a: "#e6e6ea" }] },
  { id: "blessed", name: "Bendita", group: "oscuras", a: "#fafaf8", ink: "#0d0c10", font: "Great Vibes", bg: "#fbfbf9", halo: true, pad: [130, 24, 18],
    layers: [{ img: "lace_ink", at: "xt", w: 330, dy: 5, h: 66, flat: true }, { img: "rosary_one", at: "t", w: [70, 24, 92], dy: 48, flat: true, move: ["swing", 5] }],
    variants: [{ name: "Papel", dot: "#f3f3ef" }, { name: "Noche", dot: "#141318", filter: "invert(1)", ink: "#f3f2f6", a: "#0b0b0d" }, { name: "Rosa seca", dot: "#dcc3c3", filter: "sepia(.55) hue-rotate(-40deg) saturate(1.2)", ink: "#2c0d14" }] },
  { id: "holywar", name: "Guerra de ángeles", group: "oscuras", a: "#f1f1f4", ink: "#121116", font: "UnifrakturCook", bg: "radial-gradient(80% 70% at 50% 30%, #ffffff, #dcdde5)", halo: true, pad: [104, 24, 16],
    layers: [{ img: "wings_ink", at: "t", w: [215, 95, 560], dy: 2, flat: true, move: ["float", 6] }],
    variants: [{ name: "Blanco", dot: "#e6e7ec" }, { name: "Caído", dot: "#1b1a1f", filter: "invert(1)", ink: "#f2f1f5", a: "#0e0e10" }, { name: "Sangre", dot: "#8f1220", filter: "invert(1) sepia(1) saturate(5) hue-rotate(-52deg) brightness(.8)", ink: "#ffe1dd", a: "#1a0407" }] },
  { id: "eyes", name: "Te miran", group: "extremos", a: "#e6eaf2", ink: "#14121c", font: "Courier New", bg: "linear-gradient(180deg, #f4f6fb, #dde2ec)", halo: true, pad: [160, 18, 14],
    layers: [{ img: "stare", at: "t", w: [180, 68, 290], dy: -4, flat: true, move: ["blink", 6] }],
    variants: [{ name: "Fotocopia", dot: "#e3e6ee" }, { name: "Negativo", dot: "#1b1a22", filter: "invert(1)", ink: "#f0eef6", a: "#100f14" }, { name: "Rojo", dot: "#a3141f", filter: "invert(1) sepia(1) saturate(6) hue-rotate(-55deg) brightness(.9)", ink: "#ffdcd6", a: "#140304" }] },
  { id: "page", name: "Página maldita", group: "extremos", a: "#f3efea", ink: "#2a0709", font: "Courier New", bg: "#dfe3ea", border: "1px solid #6f7684", halo: true, pad: [60, 20, 18],
    layers: [{ at: "css", cls: "scr", style: { inset: "50px 4px 4px", background: "#f8f5f1", boxShadow: "inset 0 0 0 1px #7d8494" } }, { at: "css", cls: "web" }, { img: "veins", at: "br", w: [200, 92, 460], dx: 5, dy: 5, flip: "scaleY(-1)", flat: true, opacity: 0.42 }],
    variants: [{ name: "Venas", dot: "#c02a24" }, { name: "Moho", dot: "#7d8a5a", filter: "hue-rotate(85deg) saturate(.55)", ink: "#1f2a12" }, { name: "Negativo", dot: "#26262a", filter: "invert(1) hue-rotate(180deg)", ink: "#f4f1ef", a: "#121110" }] },
  { id: "wave", name: "©2007", group: "internet", a: "#eeeeef", ink: "#131316", font: "Playfair Display", bg: "linear-gradient(rgba(240, 240, 242, .5) 0 0), url(/temas/bg_onda.webp) 60% 26% / auto 180%", border: "1px solid #85868c", pad: [34, 18, 46], halo: true,
    layers: [{ at: "css", cls: "player" }, { img: "parlantes", at: "tr", w: [44, 18, 76], dx: 8, dy: -16, move: ["beat", 1.2] }],
    variants: [{ name: "Fotocopia", dot: "#dcdcde" }, { name: "Negativo", dot: "#26262a", filter: "invert(1)", ink: "#f1f1f4", a: "#121214" }, { name: "Cianotipo", dot: "#8fa9c4", filter: "sepia(1) hue-rotate(172deg) saturate(1.5)", ink: "#0f2744" }] },
  { id: "grave", name: "Cementerio", group: "mundos", a: "#4a2440", ink: "#ffeedd", font: "Playfair Display", bg: `linear-gradient(transparent calc(100% - 30px), #08080c 0), ${pic("bg_ocaso", "50% 100%")}`, pad: [22, 18, 104],
    layers: [{ img: "graves", at: "xb", w: 330, h: 100, dy: 14, flat: true }],
    variants: [{ name: "Ocaso", dot: "#c65a4c" }, { name: "Niebla", dot: "#8d8d96", filter: GREY, ink: "#f3f3f6" }, { name: "Luna verde", dot: "#4d8a6a", filter: "grayscale(1) sepia(1) hue-rotate(95deg) saturate(1.5)", ink: "#e6f7ea" }] },
  { id: "hud", name: "Expediente rosa", group: "internet", a: "#0c0b0f", ink: "#f4eef2", font: "Space Mono", bg: "linear-gradient(90deg, #a9566f, #c2708a 60%, #a9566f)", pad: [46, 14, 50], glass: "#0c0b0f", panel: { borderRadius: 0, boxShadow: "0 0 0 1px #f0ecf0, 0 0 0 4px #0c0b0f, 7px 7px 0 4px rgba(12, 11, 15, .35)", padding: "10px 12px 4px" },
    layers: [{ img: "hud_rotulo", at: "tl", w: [120, 50, 230], dx: 10, dy: 10, flat: true }, { img: "hud_grilla", at: "br", w: [32, 12, 50], dx: 10, dy: 6, flat: true }, { img: "hud_barras", at: "bl", w: [70, 30, 130], dx: 10, dy: 12, flat: true }, { img: "hud_barras", at: "tr", w: [34, 14, 60], dx: 10, dy: 14, flat: true, move: ["nudge", 2] }],
    variants: [{ name: "Malva", dot: "#b9657f" }, { name: "Acero", dot: "#6f86a8", filter: "hue-rotate(-125deg) saturate(.7)", ink: "#eaf0f8" }, { name: "Ámbar", dot: "#c08a3c", filter: "hue-rotate(60deg)", ink: "#fff1da" }] },
];
