/**
 * Miniaturas guardadas en Supabase (2026-11-29; migration 20261129010000). Next to each picture of the bucket:
 *   <name>.v1a<w>.webp — animated (phone profile, Feed, Stickers, fragments) · <name>.v1s<w>.webp — still (first frame)
 * made once (at upload, or by the backfill) with the same recipe as /api/thumb (src/server/thumbRender.ts) and served
 * straight from Supabase: Vercel stops computing and delivering pictures. Names never change (UUID + size + "v1"), so
 * they are cached for a year; a new recipe would be "v2". If a copy is not there yet, /api/thumb answers as before
 * (ThumbFallback for <img>, thumbs_ready for the phone profile). NEXT_PUBLIC_THUMBS_DIRECT=0 goes back to /api/thumb.
 *
 * 2026-11-29 (pedido del usuario: "no me gusta que se hagan tantas copias"): only THREE copies are kept — a400 (small,
 * animated), a960 (medium, animated) and s240 (still) — and only when lighter than the original; a missing copy means
 * "use the original" (it is already as light), never /api/thumb.
 */
export const THUMB_V = "v1";
export const VARIANT_SIZES = [160, 240, 400, 640, 960, 1280] as const;
/** Still copies only where they are used (Fragments: 96 / 200 px → 240). */
export const STILL_SIZES = [240] as const;
/** The animated copies that are kept. */
export const ANIM_KEEP = [400, 960] as const;
export const animSize = (px: number) => (px <= 400 ? 400 : 960);
export const VARIANT_RE = /\.v1([as])(160|240|400|640|960|1280)\.webp$/;
export const BUCKET_PATH = "/storage/v1/object/public/canvas-assets/";

export const DIRECT_THUMBS = process.env.NEXT_PUBLIC_THUMBS_DIRECT !== "0";

export const pickSize = (px: number, sizes: readonly number[] = VARIANT_SIZES) =>
  sizes.find(s => s >= px) ?? sizes[sizes.length - 1];

export const variantName = (name: string, w: number, anim: boolean) => `${name}.${THUMB_V}${anim ? "a" : "s"}${w}.webp`;
export const isVariantName = (name: string) => VARIANT_RE.test(name);

/** The copies one picture can get (each one only if lighter than the original). */
export function variantsToMake(name: string): { name: string; w: number; anim: boolean }[] {
  return [
    ...ANIM_KEEP.map(w => ({ name: variantName(name, w, true), w, anim: true })),
    ...STILL_SIZES.map(w => ({ name: variantName(name, w, false), w, anim: false })),
  ];
}

/** The bucket path of a public URL of ours ("uid/uuid.webp"), or null. */
export function bucketName(url: string, supabaseUrl: string): string | null {
  if (!supabaseUrl || !url.startsWith(supabaseUrl.replace(/\/$/, "") + BUCKET_PATH)) return null;
  const raw = url.slice(supabaseUrl.replace(/\/$/, "").length + BUCKET_PATH.length).split(/[?#]/)[0];
  try { return decodeURIComponent(raw); } catch { return null; }
}

const encodePath = (n: string) => n.split("/").map(encodeURIComponent).join("/");

/** The stored copy's public URL for a picture of ours (or null when it is not ours / not a picture / a copy already). */
export function variantUrl(url: string, w: number, anim: boolean, supabaseUrl: string): string | null {
  const name = bucketName(url, supabaseUrl);
  if (!name || isVariantName(name) || !/\.(jpe?g|png|webp|gif|avif)$/i.test(name)) return null;
  return supabaseUrl.replace(/\/$/, "") + BUCKET_PATH + encodePath(variantName(name, w, anim));
}

/** A stored copy's URL → the /api/thumb URL that makes the same picture (used when the copy is missing). */
export function variantFallback(src: string, supabaseUrl: string): string | null {
  const name = bucketName(src, supabaseUrl);
  const m = name ? VARIANT_RE.exec(name) : null;
  if (!name || !m) return null;
  const orig = supabaseUrl.replace(/\/$/, "") + BUCKET_PATH + encodePath(name.replace(VARIANT_RE, ""));
  return `/api/thumb?${m[1] === "a" ? "anim=1&" : ""}w=${m[2]}&u=${encodeURIComponent(orig)}`;
}

/** A stored copy's URL → its original picture (anything else unchanged). */
export function variantOriginal(src: string, supabaseUrl: string): string {
  const name = bucketName(src, supabaseUrl);
  if (!name || !VARIANT_RE.test(name)) return src;
  return supabaseUrl.replace(/\/$/, "") + BUCKET_PATH + encodePath(name.replace(VARIANT_RE, ""));
}
