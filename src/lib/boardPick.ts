"use client";
/**
 * Stickers e imágenes desde MyBoard (2026-12-21, pedido del usuario): al agregar un sticker a la card o una imagen a
 * la sala se puede subir una nueva o elegirla de MyBoard (Reposts, mis boards, boards a los que me suscribí).
 *
 * Sin pérdida de datos: una imagen que está en MI carpeta del bucket se usa tal cual (mi limpieza la respeta porque mi
 * card/sala la nombra). Una de otra persona (Reposts o un board suscripto) se COPIA a mi carpeta con la subida de
 * siempre: si su dueña la borra, mi sticker no se rompe. Esa copia pasa por los mismos límites (MB, 100 archivos) y por
 * la moderación como cualquier subida. Las de fuera del bucket (ejemplos de myLand) también se usan tal cual.
 */
import { createClient } from "@/lib/supabase/client";

const BUCKET = "/storage/v1/object/public/canvas-assets/";

/** The signed-in user's id, or null. */
export async function myUserId(): Promise<string | null> {
  const { data } = await createClient().auth.getSession().then(r => r, () => ({ data: { session: null } }));
  return data.session?.user.id ?? null;
}

/** True if the picture can be used as is: it is in my own folder, or it isn't a file of the bucket at all. */
export function usableAsIs(src: string, me: string): boolean {
  const at = src.indexOf(BUCKET);
  if (at < 0) return !/^blob:|^data:/.test(src);
  return src.slice(at + BUCKET.length).startsWith(`${me}/`);
}

/** The original picture as a File, to upload a copy of it (strips any thumbnail query). */
export async function fileFromSrc(src: string): Promise<File> {
  const url = src.split("?")[0];
  const res = await fetch(url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  const blob = await res.blob();
  const type = blob.type || "image/png";
  const ext = (url.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "") || type.split("/")[1] || "png";
  return new File([blob], `myboard.${ext}`, { type, lastModified: Date.now() });
}

/** A picture's natural size from its URL (1:1 if it can't be read). */
export function sizeOfSrc(src: string): Promise<{ w: number; h: number }> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = src;
  });
}

/**
 * A new card sticker from a MyBoard picture: as is if it is mine, else a copy uploaded to my folder. Null if the copy
 * failed (uploadToStorage already told the user why: MB, files, size).
 */
export async function addStickerFromBoard(src: string, cardW: number, cardH: number) {
  const [{ newSticker }, me] = await Promise.all([import("@/lib/stickerGeometry"), myUserId()]);
  if (!me) return null;
  try {
    let url = src.split("?")[0];
    if (!usableAsIs(url, me)) {
      const { uploadToStorage } = await import("@/lib/storage");
      url = (await uploadToStorage(await fileFromSrc(url))).publicUrl;
    }
    const size = await sizeOfSrc(url);
    return newSticker(crypto.randomUUID(), url, size.w, size.h, cardW, cardH);
  } catch {
    return null;
  }
}
