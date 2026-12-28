/**
 * Temas de tinta (2026-12-27): flat drawings on a board of cells, two or three inks, one strong gesture and a lot of air. Drawn for myLand
 * (scripts in docs/temas-tinta). Nothing is ever stretched or blurred: a cell is exactly 1, 2, 3 or 4 px (`inkPx`), the colors are the
 * theme's own (`pal`, no filters), and each drawing is a small SVG used as a mask.
 */
import type { ArtBoxDef, ArtInk, ArtVariant } from "./artBoxes";
import type { InkName } from "./inkSizes";

export const INK_IDS = ["gate", "ironheart", "garden", "stitch", "stars", "bluecross", "voices", "watch", "stain", "rust", "crosses", "sketch", "filet", "card", "harlequin", "window", "blossom", "wings"] as const;

/** A drawing: its ink (place in `pal`), and where it hangs, in cells from that edge ("c" = centered). */
const d = (svg: InkName, c: number, x: ArtInk["x"], y: ArtInk["y"], o: Partial<ArtInk> = {}): ArtInk => ({ at: "ink", svg, c, x, y, ...o });
const v = (name: string, pal: string[], ink: string, dot = pal[1]): ArtVariant => ({ name, dot, pal, ink, a: pal[0] });
type Def = Omit<ArtBoxDef, "a" | "ink" | "bg" | "pad"> & Required<Pick<ArtBoxDef, "room">> & { bg?: string };
/** Its first variant is how it looks by itself. */
const ink = (b: Def): ArtBoxDef => ({ bg: "var(--c0)", ...b, a: b.variants[0].a!, ink: b.variants[0].ink!, pad: [0, 0, 0] });

export const INK_BOXES: ArtBoxDef[] = [
  ink({ id: "gate", aura: ["neon", "var(--c1)"], name: "Reja", group: "oscuras", font: "Space Mono", room: [8, 7, 6, 36],
    layers: [d("gate", 1, ["l", 3], ["t", 0], { rep: "y" }), { at: "css", cls: "line", style: { inset: "calc(var(--px) * 3) calc(var(--px) * 3) calc(var(--px) * 3) calc(var(--px) * 5)", color: "var(--c1)" } }],
    variants: [v("Rosa", ["#0b080a", "#f25aa6"], "#ffd9ea"), v("Hueso", ["#5a0f1c", "#f0dcc0"], "#fbeedb"), v("Tinta", ["#eee9e1", "#1a1719"], "#1a1719"), v("Agua", ["#17323a", "#a9d3cf"], "#e4f3f1")] }),
  ink({ id: "ironheart", aura: ["hard", "var(--c1)"], name: "Corazón de hierro", group: "kawaii", font: "Playfair Display", room: [57, 8, 5, 8], center: true,
    layers: [d("hierro", 1, ["c", 0], ["t", 6])],
    variants: [v("Rosa", ["#fdf4f6", "#ef6aa8"], "#a5316a"), v("Noche", ["#120d11", "#f3e6d4"], "#f7ecdd"), v("Vino", ["#f4d9dd", "#7a1230"], "#6a0f2a"), v("Hielo", ["#1c2c4c", "#c3d8f5"], "#e6effc")] }),
  ink({ id: "garden", name: "Jardín cerrado", group: "suaves", font: "Playfair Display", room: [18, 8, 55, 8], bg: "linear-gradient(180deg, var(--c0), var(--c2))",
    layers: [d("estrella8", 3, ["r", 8], ["t", 2], { move: ["twinkle", 4] }), d("estrella5", 3, ["r", 32], ["t", 3], { move: ["twinkle", 3, -1.5] }), d("reja", 1, ["l", 0], ["b", 0], { rep: "x" })],
    variants: [v("Atardecer", ["#c9b8d9", "#1d1622", "#f3c9b8", "#fff6e6"], "#2c2036", "#e9b6b0"), v("Noche", ["#0f1836", "#04060f", "#3b4a86", "#f4ecc6"], "#eef1ff", "#3b4a86"), v("Niebla", ["#dfe3e2", "#23302c", "#aebfb8", "#ffffff"], "#1f2c28", "#8fa69d"), v("Rojo", ["#5c0f18", "#140306", "#c8442f", "#ffd9a8"], "#ffe9d6", "#c8442f")] }),
  ink({ id: "stitch", aura: ["hard", "var(--c1)"], name: "Punto cruz", group: "suaves", font: "Courier New", room: [30, 29, 5, 7],
    layers: [d("malla", 1, ["r", 0], ["t", 2])],
    variants: [v("Papel", ["#f7f6f1", "#131215"], "#1b1a1d", "#d9d6cc"), v("Carbón", ["#151417", "#e9e4d8"], "#efeadf", "#2c2a2e"), v("Rojo", ["#f5efe4", "#a3202a"], "#7d141d"), v("Añil", ["#e6ebf2", "#22387a"], "#1c2f68")] }),
  ink({ id: "stars", aura: ["halo", "var(--c1)"], name: "Estrellas", group: "mundos", font: "Space Mono", room: [35, 7, 5, 7],
    layers: [d("estrella22", 1, ["r", -7], ["t", -12], { move: ["twinkle", 5] }), d("estrella14", 1, ["l", 26], ["t", 3], { move: ["twinkle", 4, -2] }), d("estrella8", 1, ["l", 6], ["t", 12], { move: ["twinkle", 3, -1] }), d("estrella5", 1, ["l", 58], ["t", 4])],
    variants: [v("Noche", ["#10142e", "#dfe6ff"], "#f2f4ff", "#2a3364"), v("Papel", ["#f4f2ec", "#17161a"], "#17161a", "#cfcbc0"), v("Cobre", ["#2b1712", "#f0b487"], "#ffe6d3"), v("Menta", ["#d3e6da", "#1f4a3a"], "#17392d", "#9cc4ae")] }),
  ink({ id: "bluecross", aura: ["hard", "var(--c1)"], name: "Pantalla azul", group: "internet", font: "Space Mono", room: [33, 35, 5, 7],
    layers: [d("pantalla", 1, ["r", 0], ["t", 0])],
    variants: [v("Azul", ["#fbfbfd", "#0d1be0"], "#0d1be0"), v("Negativo", ["#0d1be0", "#f4f5ff"], "#ffffff", "#6f78f0"), v("Rojo", ["#0a0809", "#d0202c"], "#ff8d8d"), v("Verde", ["#dfe5d6", "#24402b"], "#1c3322", "#7f9a78")] }),
  ink({ id: "voices", aura: ["neon", "var(--c1)"], name: "Voces", group: "extremos", font: "DM Sans", room: [8, 7, 5, 45],
    layers: [d("voces", 1, ["l", 1], ["t", 0], { rep: "y" }), d("voces2", 2, ["l", 21], ["t", 0], { rep: "y" })],
    variants: [v("Rojo", ["#070506", "#d3122f", "#5a4146"], "#f6e9ea"), v("Papel", ["#f3efe6", "#1a181a", "#c9b9a8"], "#1a181a", "#c9b9a8"), v("Lila", ["#17112a", "#a98be0", "#473a70"], "#efe8ff"), v("Pantano", ["#0c140f", "#7fae7a", "#2f4a38"], "#e3f0e0")] }),
  ink({ id: "watch", aura: ["halo", "var(--c1)"], name: "Vigilia", group: "extremos", font: "Courier New", room: [51, 7, 5, 7],
    layers: [d("ojos", 1, ["l", 0], ["t", 0], { rep: "x" })],
    variants: [v("Rojo", ["#050304", "#b3121c"], "#f3c9c9"), v("Blanco", ["#efece6", "#121013"], "#121013", "#d5d0c6"), v("Celeste", ["#0b1524", "#8fc0dd"], "#d9ecf7"), v("Rosa", ["#f2ccd6", "#7a1a3c"], "#6a1433")] }),
  ink({ id: "stain", name: "Mancha", group: "extremos", font: "Playfair Display", room: [42, 8, 5, 7],
    layers: [d("mancha", 1, ["r", 0], ["t", -20]), d("mancha2", 1, ["r", 0], ["b", 0], { flip: "scaleX(-1)", soft: 0.16 })],
    variants: [v("Sangre", ["#f8f3ec", "#94121b"], "#3a0a0e"), v("Tinta", ["#f1efe9", "#17161b"], "#17161b", "#5b5a60"), v("Noche", ["#0c090b", "#a3161f"], "#f5dcdc", "#5c0c12"), v("Mora", ["#e9e2ee", "#4a2467"], "#2f1445")] }),
  ink({ id: "rust", name: "Óxido", group: "oscuras", font: "Courier New", room: [50, 8, 5, 8],
    layers: [d("oxido", 1, ["l", 0], ["t", 0], { rep: "x" }), d("oxido2", 2, ["l", 0], ["t", 0], { rep: "x" })],
    variants: [v("Óxido", ["#ebe8df", "#a0481c", "#33171a"], "#33171a"), v("Musgo", ["#e4e6da", "#7b8a3c", "#26331f"], "#26331f"), v("Brea", ["#b9b4ad", "#3a3338", "#100d10"], "#141114"), v("Cobre", ["#15201f", "#5fa394", "#8a4a2c"], "#dcebe6")] }),
  ink({ id: "crosses", name: "Cruces pintadas", group: "kawaii", font: "DM Sans", room: [54, 8, 5, 8],
    layers: [d("cruces", 0, ["l", 0], ["t", 0], { rep: "x", raw: true })],
    variants: [v("Papel", ["#fdfbf6"], "#2a2333", "#f5efe2"), v("Rosa", ["#f8dbe2"], "#5a1a38", "#f1b9c8"), v("Cielo", ["#cfe0ea"], "#1c3447", "#a9c8da"), v("Crema", ["#f1e2b4"], "#4a3410", "#e3cd86")] }),
  ink({ id: "sketch", name: "Boceto", group: "suaves", font: "Courier New", room: [31, 7, 5, 21],
    layers: [d("eslabon", 2, ["l", 23], ["t", 0], { rep: "y", rows: 2 }), d("carbon", 1, ["l", 0], ["t", 0]), d("trazo", 3, ["r", -5], ["t", -11])],
    variants: [v("Lápiz", ["#fafaf8", "#3a393c", "#bdbcbe", "#5a7cc9"], "#232226", "#dcdcdf"), v("Pizarra", ["#23282a", "#d5d8d2", "#5b6462", "#e0a8a0"], "#eef0ea"), v("Sepia", ["#efe4cf", "#5a3a22", "#c9ae88", "#a23a2c"], "#40281a", "#c9ae88")] }),
  ink({ id: "filet", name: "Puntilla", group: "suaves", font: "Playfair Display", room: [45, 8, 5, 8],
    layers: [d("puntilla", 1, ["l", 0], ["t", 0], { rep: "x" })],
    variants: [v("Cielo", ["#a9c0d8", "#ffffff"], "#14263c"), v("Rosa", ["#d99aa9", "#fff6f3"], "#4a1220"), v("Luto", ["#f0ebe4", "#17141a"], "#17141a", "#8d8790"), v("Oliva", ["#59603a", "#f3ecd3"], "#fbf6e4")] }),
  ink({ id: "card", aura: ["hard", "var(--c1)"], name: "Naipe", group: "oscuras", font: "Playfair Display", room: [51, 14, 9, 14], center: true,
    layers: [{ at: "css", cls: "line", style: { inset: "calc(var(--px) * 3)", color: "var(--c1)" } }, { at: "css", cls: "line", style: { inset: "calc(var(--px) * 5)", color: "var(--c1)" } }, d("naipe", 1, ["c", 0], ["t", -8], { move: ["beat", 3] }),
      d("corazon", 1, ["l", 9], ["t", 9]), d("corazon", 1, ["r", 9], ["t", 9])],
    variants: [v("Corazón", ["#f7f1e3", "#b3182a"], "#5c0f1a"), v("Negro", ["#141114", "#e7d9bd"], "#f5ebd6"), v("Rosa", ["#f7c6d3", "#8f1440"], "#6d0f31"), v("Verde", ["#1d4a36", "#f1e6c8"], "#f8f1dc")] }),
  ink({ id: "harlequin", aura: ["hard", "var(--c1)"], name: "Arlequín", group: "extremos", font: "Bebas Neue", room: [7, 7, 5, 31],
    layers: [d("rombo", 1, ["l", 0], ["t", 0], { rep: "y" }), d("rombo2", 2, ["l", 0], ["t", 0], { rep: "y" })],
    variants: [v("Vino", ["#f2e8d6", "#8a1a33", "#1c181a"], "#1c181a"), v("Circo", ["#e9d9a6", "#2f6f73", "#b5452f"], "#2a2113", "#2f6f73"), v("Noche", ["#131116", "#d9d3e6", "#6d4aa0"], "#efeaf8", "#6d4aa0"), v("Chicle", ["#fbe6ec", "#e27a9c", "#5b2340"], "#5b2340")] }),
  ink({ id: "window", aura: ["halo", "var(--c1)"], name: "Vitral", group: "oscuras", font: "UnifrakturCook", room: [46, 8, 5, 8],
    layers: [d("vitral1", 1, ["l", 0], ["t", 4], { rep: "x" }), d("vitral2", 2, ["l", 0], ["t", 4], { rep: "x" }), d("vitral3", 3, ["l", 0], ["t", 4], { rep: "x" }), d("vitral", 4, ["l", 0], ["t", 4], { rep: "x" })],
    variants: [v("Noche", ["#1b1a2c", "#3f6fc0", "#d9a441", "#b3283c", "#07060d"], "#eee6d2", "#3f6fc0"), v("Alba", ["#d9cdb8", "#e79a6a", "#f2d27a", "#c2566a", "#33262a"], "#33262a", "#e79a6a"), v("Bosque", ["#14231c", "#4f9a6a", "#d3c25a", "#2f6f8a", "#050a07"], "#e6eeda", "#4f9a6a")] }),
  ink({ id: "blossom", name: "Rama en flor", group: "mundos", font: "Playfair Display", room: [47, 14, 5, 7],
    layers: [d("rama", 1, ["r", 0], ["t", -10]), d("rama2", 2, ["r", 0], ["t", -10]), d("rama3", 3, ["r", 0], ["t", -10]), d("rama4", 4, ["r", 0], ["t", -10]), d("petalo", 3, ["l", 14], ["t", 24], { move: ["sway", 4] })],
    variants: [v("Añil", ["#17223f", "#8a6a55", "#5f8f74", "#f3cdd3", "#d9973a"], "#f3eee6", "#f3cdd3"), v("Celadón", ["#cfdccb", "#4a3a30", "#4f7a55", "#fbf6ec", "#c2473a"], "#23352a", "#9fbd9c"), v("Laca", ["#8f1f22", "#1f1012", "#d9a94a", "#f7e6d3", "#1f1012"], "#fdeedd"), v("Negro", ["#131114", "#6b5a52", "#8a8f5a", "#e2707a", "#f3d58a"], "#f3e9e2", "#e2707a")] }),
  ink({ id: "wings", name: "Alas", group: "extremos", font: "UnifrakturCook", room: [46, 8, 5, 8], center: true,
    layers: [d("alas", 1, ["c", 0], ["t", 4]), d("alas2", 2, ["c", 0], ["t", 4], { move: ["beat", 2.4] })],
    variants: [v("Polvo", ["#efd6db", "#1c1417", "#b3132b"], "#2c1218", "#e3b3bd"), v("Negro", ["#0c0a0c", "#ece4da", "#c21a2c"], "#f3ebe0", "#4a0d14"), v("Cielo", ["#bccfe0", "#ffffff", "#d0406a"], "#1a2f45"), v("Oro", ["#3a0f1a", "#dcb45c", "#f3e3c0"], "#f6e8cc")] }),
];
