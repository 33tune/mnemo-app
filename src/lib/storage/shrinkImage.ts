"use client";
import { shrinkSize, shouldShrink, isAnimatedImageHeader, contentTypeFor } from "./uploadRules";

/**
 * Pictures are stored small (2026-10-27): at most IMAGE_MAX_SIDE on the long
 * side, re-encoded as WebP (JPEG where the browser can't write WebP and the
 * picture has no transparency). Storage and every visitor's download shrink
 * ~10×. GIFs, SVGs and animated WebP / PNG go as they are (a canvas keeps
 * only the first frame), and so does any file the re-encode
 * would not make smaller. Never throws: on any problem the original goes.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (!shouldShrink(file) || typeof createImageBitmap !== "function") return file;
  try {
    if (isAnimatedImageHeader(new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer()))) return file;
    const bmp = await createImageBitmap(file);
    const size = shrinkSize(bmp.width, bmp.height);
    if (!size) { bmp.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) { bmp.close(); return file; }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, size.w, size.h);
    bmp.close();
    const toBlob = (type: string) => new Promise<Blob | null>(res => canvas.toBlob(res, type, 0.86));
    let blob = await toBlob("image/webp");
    if (blob && blob.type !== "image/webp") {
      // No WebP encoder (older Safari): JPEG only for pictures without alpha.
      blob = file.type === "image/jpeg" ? await toBlob("image/jpeg") : null;
    }
    // Free the pixels now (iPhone Safari counts canvas memory until GC).
    canvas.width = 0; canvas.height = 0;
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const name = file.name.replace(/\.[^.]+$/, "") + "." + ext;
    return new File([blob], name, { type: blob.type, lastModified: file.lastModified });
  } catch {
    return file;
  }
}

/** Side an SVG is drawn at (it has no size of its own to respect). */
const SVG_SIDE = 1024;

/**
 * A picture browsers don't all show (HEIC, SVG, BMP…) as a WebP, PNG or JPEG (2026-12-25): before, an iPhone's HEIC was
 * stored as it came, so nobody outside Safari saw it and the moderator couldn't read it. Works when THIS browser can
 * draw it (Safari with HEIC, all of them with SVG / BMP); null = it can't, and the upload is refused with a reason.
 */
export async function convertToWeb(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const svg = contentTypeFor(file) === "image/svg+xml";
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    const k = svg ? SVG_SIDE / Math.max(w, h) : 1;
    const size = shrinkSize(w * k, h * k);
    if (!size) return null;
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, size.w, size.h);
    const toBlob = (type: string) => new Promise<Blob | null>(res => canvas.toBlob(res, type, 0.86));
    let blob = await toBlob("image/webp");
    // Safari has no WebP encoder and answers a PNG: right for an SVG (transparency), far too heavy for a photo.
    if (blob && blob.type !== "image/webp" && !svg) blob = await toBlob("image/jpeg");
    canvas.width = 0; canvas.height = 0;
    if (!blob) return null;
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type, lastModified: file.lastModified });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
