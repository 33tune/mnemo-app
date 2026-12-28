/**
 * Imágenes de los posts, para todos (2026-12-27, pedido del usuario). The picture goes from the browser straight to Cloudflare R2 and
 * is seen from there: neither Supabase nor Vercel carries it. This side makes two light copies (redrawn, so where a photo was
 * taken never travels with it), uploads them and asks for the check; only a picture that passed can go in a post, and the database
 * decides that (supabase/functions/post-image, 20261227180000_post_images.sql). Set up: docs/imagenes-posts.md.
 * Off until NEXT_PUBLIC_POST_IMAGES_URL (where the pictures are served from) exists.
 */
import { contentTypeFor, isAnimatedImageHeader, shrinkSize, uploadKind } from "@/lib/storage/uploadRules";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { createClient } from "@/lib/supabase/client";

export const POST_IMAGES_URL = (process.env.NEXT_PUBLIC_POST_IMAGES_URL || "").replace(/\/$/, "");
export const POST_IMAGES_ON = !!POST_IMAGES_URL;
export const isPostImageKey = (k: string) => k.startsWith("pi:");

/** Longest side and quality of each copy (the server takes up to COPIES in supabase/functions/post-image/imageHead.ts). */
export const SIDES = { big: 1280, small: 480 } as const;
const QUALITY = { big: 0.82, small: 0.76 } as const;
/** What a copy may weigh. Past it, it is drawn again lighter: first with less quality, then smaller. What is kept is what costs (docs/imagenes-posts.md). */
export const BUDGET = { big: 360_000, small: 80_000 } as const;
/** The tries, from the best one: how much of the quality and of the side is left. A PNG has no quality to lose, so it only gets smaller. */
export const lighter = (png: boolean): { q: number; k: number }[] =>
  png ? [1, 0.75, 0.55, 0.4].map(k => ({ q: 1, k })) : [{ q: 1, k: 1 }, { q: 0.84, k: 1 }, { q: 0.7, k: 1 }, { q: 0.7, k: 0.8 }, { q: 0.6, k: 0.65 }];
const MAX_MB = 25;

const OURS = /\/p\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
/** The copy for `px` wide: the light one for the lists. Anything that is not one of these pictures, null. */
export function postImageAt(src: string, px: number, base = POST_IMAGES_URL): string | null {
  if (!base || !src.startsWith(`${base}/`) || !OURS.test(src)) return null;
  return px <= SIDES.small ? src.replace(/\.(webp|jpg|png)$/, "-s.$1") : src;
}
/** From the light copy back to the picture. */
export const postImageWhole = (src: string) => src.replace(/(\/p\/[0-9a-f-]{36})-s\.(webp|jpg|png)$/, "$1.$2");

export const POST_IMAGE_ERRORS: Record<string, string> = {
  animated: "Los GIF y las imágenes animadas son de Pro.",
  bad_file: "Ese archivo no es una imagen.",
  too_big: `La imagen pesa más de ${MAX_MB} MB. Prueba con una más liviana.`,
  unread: "Tu navegador no puede leer esa imagen. Guárdala como JPG o PNG y prueba de nuevo.",
  bad_image: "No pudimos usar esa imagen. Prueba con otra.",
  rejected: "Esta imagen no pasó la revisión automática. Prueba con otra.",
  busy: "No pudimos revisar la imagen ahora. Prueba de nuevo en un rato.",
  image_limit: "Subiste muchas imágenes hoy. Mañana puedes seguir.",
  image_paused: "Varias de tus imágenes no pasaron la revisión. Mañana puedes volver a subir.",
  verify_required: "Verifica tu cuenta para subir imágenes.",
  not_signed_in: "Inicia sesión para subir imágenes.",
  failed: "No se pudo subir la imagen. Revisa tu conexión y prueba de nuevo.",
};
/** `code` = one of the above. */
export class PostImageError extends Error {
  constructor(readonly code: string) { super(POST_IMAGE_ERRORS[code] ?? POST_IMAGE_ERRORS.failed); }
}

type Copies = { ext: "webp" | "jpg" | "png"; big: Blob; small: Blob };

/** Why it cannot go before even reading it, or null. */
export async function refused(file: File): Promise<string | null> {
  if (uploadKind(file) !== "image") return "bad_file";
  if (contentTypeFor(file) === "image/gif" || isAnimatedImageHeader(new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer()))) return "animated";
  return file.size > MAX_MB * 1024 * 1024 ? "too_big" : null;
}

function drawn(img: HTMLImageElement, side: number, ground?: string): HTMLCanvasElement {
  // An SVG may have no size of its own.
  const size = shrinkSize(img.naturalWidth || side, img.naturalHeight || side, side)!;
  const c = document.createElement("canvas");
  c.width = size.w; c.height = size.h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new PostImageError("unread");
  if (ground) { ctx.fillStyle = ground; ctx.fillRect(0, 0, size.w, size.h); }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, size.w, size.h);
  return c;
}
const free = (c: HTMLCanvasElement) => { c.width = 0; c.height = 0; };
const blobOf = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>(done => c.toBlob(done, type, q));
function seeThrough(c: HTMLCanvasElement): boolean {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

/** The two copies, always drawn again. WebP; where the browser cannot write it (iPhone), JPEG, or PNG if it is see-through. */
export async function copiesOf(file: File): Promise<Copies> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new PostImageError("unread"); });
    /** The best one that fits its budget; if none does, the lightest. */
    const copy = async (which: keyof typeof SIDES, type: string, ground?: string): Promise<Blob | null> => {
      let best: Blob | null = null;
      for (const { q, k } of lighter(type === "image/png")) {
        const c = drawn(img, Math.round(SIDES[which] * k), ground), b = await blobOf(c, type, QUALITY[which] * q); free(c);
        if (b?.type !== type) return null;
        if (!best || b.size < best.size) best = b;
        if (best.size <= BUDGET[which]) break;
      }
      return best;
    };
    const both = async (type: string, ground?: string): Promise<[Blob, Blob] | null> => {
      const big = await copy("big", type, ground), small = big && await copy("small", type, ground);
      return big && small ? [big, small] : null;
    };
    const webp = await both("image/webp");
    if (webp) return { ext: "webp", big: webp[0], small: webp[1] };
    const probe = drawn(img, SIDES.small), clear = seeThrough(probe); free(probe);
    const png = clear ? await both("image/png") : null;
    if (png && png[0].size <= BUDGET.big * 1.5 && png[1].size <= BUDGET.small * 1.5) return { ext: "png", big: png[0], small: png[1] };
    const jpg = await both("image/jpeg", "#ffffff");
    if (!jpg) throw new PostImageError("unread");
    return { ext: "jpg", big: jpg[0], small: jpg[1] };
  } finally { URL.revokeObjectURL(url); }
}

type Answer = { error?: string; id?: string; put?: { big: string; small: string }; headers?: Record<string, string>; key?: string; src?: string };
async function ask(body: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await createClient().functions.invoke("post-image", { body });
  if (error || !data) throw new PostImageError("failed");
  return data as Answer;
}
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

export interface Uploaded { key: string; src: string;
  /** How its check ends: rejects (PostImageError) only when it cannot be used. The server finishes it with or without this page. */
  checked: Promise<void> }
const REFUSED = ["rejected", "bad_image"];
/** Asks for the check while the server is busy, for a while; after that the database keeps asking for it by itself. */
async function reviewed(id: string): Promise<void> {
  for (let i = 0; i < 4; i++) {
    if (i) await wait(5000 * i);
    const r = await ask({ action: "check", id }).catch((): Answer => ({ error: "failed" }));
    if (r.key) return;
    if (r.error && REFUSED.includes(r.error)) throw new PostImageError(r.error);
  }
}

/** Uploads a picture: ready to publish as soon as it is up, while the server checks it (a post with it stays hidden until then). Throws PostImageError. */
export async function uploadPostImage(file: File): Promise<Uploaded> {
  const why = await refused(file);
  if (why) throw new PostImageError(why);
  const c = await copiesOf(file);
  const go = await ask({ action: "start", ext: c.ext, big: c.big.size, small: c.small.size });
  if (go.error || !go.id || !go.put || !go.src) {
    if (isVerifyError({ message: go.error })) requestVerify();
    throw new PostImageError(go.error ?? "failed");
  }
  const send = (url: string, body: Blob) => fetch(url, { method: "PUT", headers: go.headers, body }).then(r => r.ok, () => false);
  if (!(await Promise.all([send(go.put.big, c.big), send(go.put.small, c.small)])).every(Boolean)) throw new PostImageError("failed");
  const checked = reviewed(go.id);
  checked.catch(() => undefined);
  return { key: `pi:${go.id}`, src: go.src, checked };
}

// ── A post that went out and whose picture did not pass: the server deleted it ──
const GONE = "ml-post-refused";
export const postRefused = (key: string) => window.dispatchEvent(new CustomEvent<string>(GONE, { detail: key }));
/** `f` gets the picture's key: whoever shows posts takes that one out. */
export function onPostRefused(f: (key: string) => void): () => void {
  const on = (e: Event) => f((e as CustomEvent<string>).detail);
  window.addEventListener(GONE, on);
  return () => window.removeEventListener(GONE, on);
}
