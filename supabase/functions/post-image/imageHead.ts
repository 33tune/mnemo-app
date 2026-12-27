// Qué es de verdad un archivo, por sus primeros bytes: el tipo, las medidas y si se mueve. Pura (src/lib/postImagesServer.test.ts).
// El moderador mira un solo cuadro: una imagen animada podría esconder otra cosa en los demás, así que no pasa.
export interface Head { ext: "webp" | "jpg" | "png"; w: number; h: number; animated: boolean }

export function imageHead(b: Uint8Array): Head | null {
  const is = (at: number, s: string) => at + s.length <= b.length && [...s].every((c, i) => b[at + i] === c.charCodeAt(0));
  const u16 = (i: number) => (b[i] << 8) | b[i + 1], u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (is(0, "RIFF") && is(8, "WEBP") && b.length >= 30) {
    if (is(12, "VP8X")) return { ext: "webp", w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), animated: (b[20] & 2) !== 0 };
    if (is(12, "VP8L") && b[20] === 0x2f) {
      const n = (b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 0;
      return { ext: "webp", w: 1 + (n & 0x3fff), h: 1 + ((n >>> 14) & 0x3fff), animated: false };
    }
    if (is(12, "VP8 ") && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) return { ext: "webp", w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff, animated: false };
    return null;
  }
  if (b[0] === 0x89 && is(1, "PNG\r\n\x1a\n") && is(12, "IHDR")) {
    const w = u32(16), h = u32(20);
    for (let i = 8; i + 8 <= b.length; i += 12 + u32(i)) {
      if (is(i + 4, "acTL")) return { ext: "png", w, h, animated: true };
      if (is(i + 4, "IDAT")) return { ext: "png", w, h, animated: false };
    }
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 <= b.length;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { ext: "jpg", w: u16(i + 7), h: u16(i + 5), animated: false };
      if (m === 0xd9 || m === 0xda) return null;
      i += 2 + u16(i + 2);
    }
  }
  return null;
}

/** The two copies a post keeps: the picture, and a light one for the lists. */
export const COPIES = { big: { side: 1600, bytes: 2_500_000 }, small: { side: 640, bytes: 700_000 } } as const;
export type CopyName = keyof typeof COPIES;
export const nameOf = (id: string, ext: string, copy: CopyName) => `p/${id}${copy === "small" ? "-s" : ""}.${ext}`;
export const fits = (h: Head | null, ext: string, copy: CopyName, bytes: number) =>
  !!h && !h.animated && h.ext === ext && h.w > 0 && h.h > 0 && Math.max(h.w, h.h) <= COPIES[copy].side && bytes <= COPIES[copy].bytes;
