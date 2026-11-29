import sharp from "sharp";

/**
 * THE thumbnail recipe (2026-11-29). /api/thumb, the copies stored at upload (/api/media/thumbs) and the backfill
 * of existing pictures all call this, so a stored copy is byte-for-byte what /api/thumb used to answer.
 * anim = every frame of a GIF / animated WebP (smaller); still = the first frame.
 */
export const THUMB_SIZES = [160, 240, 400, 640, 960, 1280] as const;

export async function renderThumb(input: Buffer, w: number, anim: boolean): Promise<Buffer> {
  return sharp(input, { animated: anim, limitInputPixels: 200_000_000 })
    .rotate().resize(w, w, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: anim ? 70 : 74, alphaQuality: 80, effort: anim ? 3 : 4 }).toBuffer();
}
