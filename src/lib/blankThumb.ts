/**
 * Fotos de cards que salieron vacías (2026-12-28, reporte del usuario): the picture of some cards had only the room's background, because the card
 * was hidden when it was taken or the browser drew nothing. New ones are looked at before they are uploaded (exploreThumb.ts) and their
 * address says so; the ones from before are looked at when they load. PURE, except `looksBlank`.
 */
/** `?v=` = the time (13 digits) and, once the card was seen in the picture, one more digit. */
export const checkedV = (now = Date.now()): string => `${now}1`;
export const isChecked = (url: string): boolean => /\?v=\d{14}$/.test(url);

export const LOOK_W = 48, LOOK_H = 60;
/** Nothing drawn in the middle: hardly any pixel changes from the one beside it. Measured on 200 real ones: it never takes a good card for an
 * empty one, and it finds the empty ones over a plain background (not over a busy wallpaper). */
export function isPlain(px: ArrayLike<number>, w = LOOK_W, h = LOOK_H): boolean {
  let busy = 0, all = 0;
  const far = (a: number, b: number) => Math.max(Math.abs(px[a] - px[b]), Math.abs(px[a + 1] - px[b + 1]), Math.abs(px[a + 2] - px[b + 2]));
  for (let y = 8; y < h - 9; y++) for (let x = 6; x < w - 7; x++) {
    const i = (y * w + x) * 4;
    all++;
    if (Math.max(far(i, i + 4), far(i, i + w * 4)) > 25) busy++;
  }
  return busy / all <= 0.05;
}
/** How much of a capture (transparent where nothing was drawn) has something. */
export function inked(px: ArrayLike<number>): number {
  let n = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 12) n++;
  return n / (px.length / 4);
}

/** A small copy of a picture, to look at its pixels. Halved step by step: in one go the browser skips pixels. */
export function smallPixels(src: HTMLImageElement | HTMLCanvasElement, w: number, h: number, from?: { x: number; y: number; w: number; h: number }): Uint8ClampedArray | null {
  try {
    const a = from ?? { x: 0, y: 0, w: "naturalWidth" in src ? src.naturalWidth : src.width, h: "naturalHeight" in src ? src.naturalHeight : src.height };
    if (!(a.w > 0 && a.h > 0)) return null;
    let cur: HTMLCanvasElement | null = null, cw = Math.max(w, Math.round(a.w / 2)), ch = Math.max(h, Math.round(a.h / 2));
    for (;;) {
      const c = document.createElement("canvas");
      c.width = cw; c.height = ch;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return null;
      if (cur) g.drawImage(cur, 0, 0, cw, ch); else g.drawImage(src, a.x, a.y, a.w, a.h, 0, 0, cw, ch);
      if (cw === w && ch === h) return g.getImageData(0, 0, w, h).data;
      cur = c; cw = Math.max(w, Math.round(cw / 2)); ch = Math.max(h, Math.round(ch / 2));
    }
  } catch { return null; }
}
/** A picture from before that came out empty. If it cannot be read, it is shown. */
export function looksBlank(img: HTMLImageElement): boolean {
  const px = smallPixels(img, LOOK_W, LOOK_H);
  return !!px && isPlain(px);
}
