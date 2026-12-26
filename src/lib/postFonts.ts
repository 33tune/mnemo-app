/**
 * Las letras de los posts (2026-12-26). They were named in fontList.ts but their files never arrived (the @import of
 * globals.css is dropped by the build), so every post showed the phone's default letter. app/layout.tsx declares them with
 * next/font under these variables: only posts read them, so no card changes. A file downloads when a post uses it.
 */
/** `k` = how much bigger it has to be drawn to look the same size as the others. */
export const POST_FONT_META: Record<string, { v?: string; css: string; w: number; lh: number; k?: number }> = {
  "DM Sans": { v: "--pf-dm", css: "'DM Sans', sans-serif", w: 600, lh: 1.16 },
  "Poppins": { v: "--pf-poppins", css: "'Poppins', sans-serif", w: 600, lh: 1.18 },
  "Space Mono": { v: "--pf-mono", css: "'Space Mono', monospace", w: 700, lh: 1.22 },
  "Playfair Display": { v: "--pf-playfair", css: "'Playfair Display', serif", w: 700, lh: 1.12 },
  "Comic Sans MS": { v: "--pf-comic", css: "'Comic Sans MS', cursive", w: 700, lh: 1.18 },
  "Dancing Script": { v: "--pf-dancing", css: "'Dancing Script', cursive", w: 700, lh: 1.12, k: 1.2 },
  "Bebas Neue": { v: "--pf-bebas", css: "'Bebas Neue', sans-serif", w: 400, lh: 1.02, k: 1.2 },
  "Pacifico": { v: "--pf-pacifico", css: "'Pacifico', cursive", w: 400, lh: 1.4 },
  "Courier New": { v: "--pf-courier", css: "'Courier New', monospace", w: 700, lh: 1.16 },
  "Impact": { v: "--pf-anton", css: "Impact, 'Arial Narrow', sans-serif", w: 400, lh: 1.16 },
  "Great Vibes": { v: "--pf-vibes", css: "'Great Vibes', cursive", w: 400, lh: 1.14, k: 1.4 },
  "Quicksand": { v: "--pf-quicksand", css: "'Quicksand', sans-serif", w: 700, lh: 1.18 },
};
/** Weight and line height a letter needs to hold a whole piece. */
export const postFontFace = (font: string): { w: number; lh: number; k: number } => ({ k: 1, ...(POST_FONT_META[font] ?? { w: 500, lh: 1.14, k: 1.22 }) });
/** The CSS family of a post's letter, or nothing when it is not one of these. */
export function postFontCss(font: string): string | undefined {
  const m = POST_FONT_META[font];
  return m && (m.v ? `var(${m.v}), ${m.css}` : m.css);
}
