/**
 * Moderador de imágenes (2026-11-29): the CSS every page uses to show a picture the moderator flagged as doubtful
 * BLURRED, and one it deleted not at all, wherever it appears (card, stickers, room, wall, Feed, Explorar,
 * the light /api/thumb copies — they carry the file name too). Files are named by random UUIDs, so the file
 * name alone is a unique, safe match. Admin review images opt out with data-mod-review.
 */
export interface HiddenFile { name: string; status: "blur" | "gone" | string }

const SAFE = /^[A-Za-z0-9._-]{16,120}$/;

export function moderationCss(list: HiddenFile[]): string {
  const blur: string[] = [], gone: string[] = [];
  for (const f of list) {
    const file = f.name.split("/").pop() ?? "";
    if (!SAFE.test(file)) continue;
    (f.status === "blur" ? blur : gone).push(file);
  }
  const sel = (files: string[], what: string) => files.map(x => `${what}[src*="${x}"]:not([data-mod-review]),[style*="${x}"]:not([data-mod-review])`).join(",");
  let css = "";
  if (blur.length) css += `${sel(blur, "img")}{filter:blur(22px) saturate(.6)!important;-webkit-filter:blur(22px) saturate(.6)!important}`;
  if (gone.length) {
    css += `${gone.map(x => `img[src*="${x}"]:not([data-mod-review])`).join(",")}{visibility:hidden!important}`;
    css += `${gone.map(x => `[style*="${x}"]:not([data-mod-review])`).join(",")}{background-image:none!important}`;
  }
  return css;
}
