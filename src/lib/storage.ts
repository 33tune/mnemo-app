"use client";
import { myLimits } from "@/lib/pro";
import { createClient } from "@/lib/supabase/client";
import { checkUpload, contentTypeFor, uploadKind, isWebImage, isAnimatedImageHeader, GIF_LIMIT_MB } from "@/lib/storage/uploadRules";
import { shrinkImage, convertToWeb } from "@/lib/storage/shrinkImage";

// Dedup concurrent uploads of the same file (same name + size + lastModified).
// Prevents double-upload when e.g. a user pastes the same image twice quickly.
const _inflight = new Map<string, Promise<UploadResult>>();

function fileKey(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

export type UploadResult = { publicUrl: string; storagePath: string };

async function _doUpload(file: File): Promise<UploadResult> {
  // Only images, MP3s and fonts, within their size limit (uploadRules.ts).
  const problem = checkUpload(file);
  if (problem) {
    if (typeof window !== "undefined") window.alert(problem);
    throw new Error(problem);
  }
  // 2026-11-30: animated WebP / PNG get the GIF limit and are re-encoded on the server like GIFs (one user had 247 MB
  // of 15 MB animations that were never shrunk).
  const ct = contentTypeFor(file);
  const animated = ct === "image/gif" || ((ct === "image/webp" || ct === "image/png" || ct === "image/apng")
    && isAnimatedImageHeader(new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer())));
  // 2026-11-30: animated PNG (APNG) is refused: every frame is a full lossless picture (15 MB for 480×270) and the
  // server tool can't read its animation to make it lighter. GIF / animated WebP are fine.
  if (animated && (ct === "image/png" || ct === "image/apng")) {
    const msg = "Las imágenes PNG animadas pesan demasiado. Súbela como GIF o WebP animado.";
    if (typeof window !== "undefined") window.alert(msg);
    throw new Error(msg);
  }
  if (animated && file.size > GIF_LIMIT_MB * 1024 * 1024) {
    const msg = `La imagen animada pesa más de ${GIF_LIMIT_MB} MB. Prueba con una más liviana o más corta.`;
    if (typeof window !== "undefined") window.alert(msg);
    throw new Error(msg);
  }
  // 2026-12-25: HEIC, SVG and the like never reach the bucket as they are (convertToWeb in shrinkImage.ts).
  if (uploadKind(file) === "image" && !isWebImage(file)) {
    const web = await convertToWeb(file);
    if (!web) {
      const msg = "Tu navegador no puede leer esa imagen (HEIC u otro formato poco común). Guárdala como JPG o PNG y vuelve a subirla.";
      if (typeof window !== "undefined") window.alert(msg);
      throw new Error(msg);
    }
    file = web;
  } else {
    // Pictures are stored small (shrinkImage.ts): less storage, faster views.
    file = await shrinkImage(file);
  }
  const supabase = createClient();
  // Space per account (USER_SPACE_MB). Asked to the database; if it can't answer, the upload goes on.
  {
    const { data: used } = await supabase.rpc("my_storage_bytes").then(r => r, () => ({ data: null }));
    if (typeof used === "number" && used + file.size > myLimits().spaceMb * 1024 * 1024) {
      const msg = `Llegaste al máximo de ${myLimits().spaceMb} MB de archivos. Saca imágenes o GIFs que no uses: el espacio se libera al día siguiente.`;
      if (typeof window !== "undefined") window.alert(msg);
      throw new Error(msg);
    }
  }
  const ext  = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const name = `${crypto.randomUUID()}.${ext}`;
  // Each user's files live in their own folder, so the daily cleanup
  // (/api/storage/cleanup) can find every file of theirs that no longer
  // appears in their room. If the bucket refuses the folder, the file goes
  // to the root as before — an upload never fails because of this.
  const { data: { session } } = await supabase.auth.getSession();
  const candidates = session?.user.id ? [`${session.user.id}/${name}`, name] : [name];
  let lastError: unknown = null;
  for (const storagePath of candidates) {
    const { error } = await supabase.storage
      .from("canvas-assets")
      .upload(storagePath, file, {
        upsert: false, contentType: contentTypeFor(file),
        // Every name is new (a UUID): the file never changes, so browsers
        // and the CDN may keep it for a year instead of re-downloading it.
        cacheControl: "31536000",
      });
    if (!error) {
      // GIFs and animated WebP / PNG: re-encoded on the server (animated WebP, much lighter).
      if (animated && storagePath.includes("/")) {
        const optimized = await optimizeGif(storagePath);
        if (optimized) { makeThumbs(optimized.storagePath); return optimized; }
      }
      if (/^image\//.test(contentTypeFor(file)) && !/svg/.test(contentTypeFor(file))) makeThumbs(storagePath);
      const { data } = supabase.storage.from("canvas-assets").getPublicUrl(storagePath);
      return { publicUrl: data.publicUrl, storagePath };
    }
    lastError = error;
  }
  console.error("[STORAGE UPLOAD ERROR]", lastError);
  // The bucket refuses a folder that already holds 100 files (migration
  // 20261028000000): say so instead of a silent failure.
  if (session && /row-level security|violates/i.test(String((lastError as { message?: string })?.message ?? ""))
      && typeof window !== "undefined") {
    // Unverified accounts get 8 files (migration 20261127030000): offer to verify.
    const { data: v } = await supabase.from("verified_users").select("user_id").eq("user_id", session.user.id).maybeSingle();
    if (!v) { const { requestVerify } = await import("@/lib/verify"); requestVerify(); }
    else window.alert("Llegaste al máximo de 100 archivos. Saca imágenes o GIFs que no uses: el espacio se libera al día siguiente.");
  }
  throw lastError;
}

/** Miniaturas guardadas en Supabase (2026-11-29): the copies of a just-uploaded picture, made on the server in the
 * background (never delays the upload; if it fails, /api/thumb answers for that picture as before). */
function makeThumbs(storagePath: string) {
  if (!storagePath.includes("/")) return;
  fetch("/api/media/thumbs", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ path: storagePath }),
  }).catch(() => {});
}

/** The uploaded GIF as an optimized animated WebP (/api/media/optimize), or
 * null to keep the original (any failure, slow server, no gain). */
async function optimizeGif(storagePath: string): Promise<UploadResult | null> {
  try {
    const res = await fetch("/api/media/optimize", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: storagePath }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) return null;
    const out = await res.json() as { path?: string; publicUrl?: string };
    return out.path && out.publicUrl ? { publicUrl: out.publicUrl, storagePath: out.path } : null;
  } catch {
    return null;
  }
}

export async function uploadToStorage(file: File): Promise<UploadResult> {
  const key = fileKey(file);

  // Return existing in-flight promise for identical file
  const existing = _inflight.get(key);
  if (existing) return existing;

  const promise = _doUpload(file).finally(() => _inflight.delete(key));
  _inflight.set(key, promise);
  return promise;
}
