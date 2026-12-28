/**
 * Marcos finos (2026-12-28): 7 frames the user sent, cut by docs/temas-marcos/cortar_finos.py. They keep their drawing as it is (`smooth`:
 * no pixel art) and never stretch: whole corners, and between them a plain stretch or a short piece that repeats whole.
 */
import type { ArtBoxDef } from "./artBoxes";

export const MARCO_IDS = ["volutas", "encaje", "lineas", "campanas", "espinas", "estrellas", "tribal"] as const;
const pic = (n: string) => `url(/temas/${n}.webp) center / cover`;
/** Black for white, and the colors as they were. */
const NIGHT = "invert(1) hue-rotate(180deg)";

export const MARCO_BOXES: ArtBoxDef[] = [
  { id: "volutas", name: "Volutas", group: "suaves", a: "#efe6d6", ink: "#17120e", font: "Playfair Display", bg: pic("bg_papel"), pad: [36, 30, 32], marco: { grow: "fine", room: [36, 34, 30], bg: 0, mat: [20, 20, 20] },
    layers: [{ at: "marco", img: "volutas", smooth: true, cut: [67, 67, 67] }],
    variants: [{ name: "Papel", dot: "#efe6d6" }, { name: "Noche", dot: "#17151a", filter: "grayscale(1) invert(1) brightness(1.1)", ink: "#f3f1ec", a: "#17151a" }, { name: "Sepia", dot: "#dcbf8e", filter: "brightness(.92) sepia(.75)", ink: "#3a2410", a: "#e6d3ad" }] },
  { id: "encaje", name: "Encaje", group: "kawaii", a: "#fff6f8", ink: "#6d1a3c", font: "Playfair Display", bg: "#fff6f8", pad: [34, 30, 32], marco: { grow: "fine", room: [29, 27, 27], bg: 7, mat: [26, 26, 26] },
    layers: [{ at: "marco", img: "encaje", smooth: true, tile: true, cut: [20, 20, 20], orn: [27, 27, 27] }],
    variants: [{ name: "Vino", dot: "#7c1e44" }, { name: "Azul", dot: "#2b4a9c", filter: "hue-rotate(-112deg)", ink: "#1c2f6b", a: "#f4f7ff" }, { name: "Noche", dot: "#1a0d13", filter: NIGHT, ink: "#ffd3e2", a: "#1a0d13" }] },
  { id: "lineas", name: "Líneas", group: "suaves", a: "#faf7ff", ink: "#43277a", font: "Quicksand", bg: "#faf7ff", pad: [40, 32, 36], marco: { grow: "dense", room: [36, 33, 34], bg: 0, mat: [25, 25, 25] },
    layers: [{ at: "marco", img: "lineas", smooth: true, cut: [77, 75, 77] }],
    variants: [{ name: "Lavanda", dot: "#9b7ad0" }, { name: "Menta", dot: "#4aa386", filter: "hue-rotate(-108deg) saturate(.8)", ink: "#15503d", a: "#f3fbf8" }, { name: "Noche", dot: "#1b1230", filter: "invert(1) hue-rotate(180deg) brightness(1.15)", ink: "#e9ddff", a: "#0b0812" }] },
  { id: "campanas", name: "Campanas", group: "extremos", a: "#fbf7fd", ink: "#5a1a66", font: "Space Mono", bg: "linear-gradient(180deg, #fff 55%, #f1e4f6)", pad: [62, 12, 34], marco: { grow: "fine", room: [54, 9, 28], bg: 3, mat: [51, 7, 9] },
    layers: [{ at: "marco", img: "campanas", smooth: true, loose: true, cut: [54, 6, 36], orn: [54, 6, 36] }],
    variants: [{ name: "Lila", dot: "#c04fd0" }, { name: "Verde", dot: "#4fb35a", filter: "hue-rotate(175deg)", ink: "#174d20", a: "#f6fdf6" }, { name: "Negativo", dot: "#111014", filter: "invert(1)", ink: "#c9f7cf", a: "#0a080b" }] },
  { id: "espinas", aura: ["halo", "#d1121e"], name: "Espinas", group: "oscuras", a: "#f3ebe4", ink: "#5b0a10", font: "UnifrakturCook", bg: "radial-gradient(75% 75% at 50% 50%, #fbf5ef, #eadcd2)", pad: [40, 36, 36], marco: { grow: "dense", room: [32, 29, 29], bg: 8 },
    layers: [{ at: "marco", img: "espinas", smooth: true, cut: [79, 64, 79] }],
    variants: [{ name: "Hueso", dot: "#d1121e" }, { name: "Cripta", dot: "#2a1a4d", filter: "hue-rotate(-110deg) brightness(1.02)", ink: "#26134f", a: "#e9e6f2" }, { name: "Ceniza", dot: "#8b8b92", filter: "grayscale(1) brightness(1.05)", ink: "#1c1b1f", a: "#ececec" }] },
  { id: "estrellas", name: "Estrellitas", group: "internet", a: "#050305", ink: "#ffd6f0", font: "Space Mono", bg: "#050305", pad: [28, 28, 26], marco: { grow: "fine", room: [20, 21, 18], bg: 0, mat: [17, 17, 17] },
    layers: [{ at: "marco", img: "estrellas", smooth: true, cut: [18, 18, 18], orn: [18, 18, 18] }],
    variants: [{ name: "Rosa", dot: "#ff6ac4" }, { name: "Celeste", dot: "#5fc8ff", filter: "hue-rotate(-122deg)", ink: "#d8f1ff" }, { name: "Lima", dot: "#b6e23c", filter: "hue-rotate(125deg) brightness(1.6)", ink: "#f0ffd0" }, { name: "Blanco", dot: "#f2f2f4", filter: "grayscale(1) brightness(1.7)", ink: "#f5f5f7" }] },
  { id: "tribal", aura: ["halo", "#ff1fae"], name: "Tribal", group: "extremos", a: "#0a0308", ink: "#ffd9f1", font: "Space Mono", bg: "radial-gradient(80% 80% at 50% 50%, #1c0616, #070206 75%)", pad: [44, 34, 40], marco: { grow: "dense", room: [37, 33, 37], bg: 14 },
    layers: [{ at: "marco", img: "tribal", smooth: true, tile: true, cut: [81, 54, 81] }],
    variants: [{ name: "Fucsia", dot: "#e3189c" }, { name: "Ácido", dot: "#8fe01c", filter: "hue-rotate(120deg) brightness(1.25)", ink: "#eaffcf" }, { name: "Sangre", dot: "#d3141c", filter: "hue-rotate(38deg)", ink: "#ffd8d4" }, { name: "Cromo", dot: "#c4c4cc", filter: "grayscale(1) brightness(1.7)", ink: "#f2f2f5" }] },
];
