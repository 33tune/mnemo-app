import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { renderThumb } from "@/server/thumbRender";
import { variantsToMake } from "@/lib/thumbVariants";

// Miniaturas guardadas en Supabase (2026-11-29): right after an upload, the copies of the caller's own picture are
// made ONCE (same recipe as /api/thumb) and stored next to it; from then on everyone gets them straight from
// Supabase. The original is never touched. Any failure is harmless: /api/thumb keeps answering for that picture.
export const runtime = "nodejs";
export const maxDuration = 60;

const BUCKET = "canvas-assets";
const PATH_RE = /^([0-9a-f-]{36})\/[0-9a-f-]{36}(-gif)?\.(jpe?g|png|webp|gif|avif)$/i;

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { path } = (await req.json().catch(() => ({}))) as { path?: string };
  const m = typeof path === "string" ? PATH_RE.exec(path) : null;
  if (!path || !m || m[1] !== user.id) return NextResponse.json({ error: "Bad path" }, { status: 400 });

  try {
    // 2026-12-14: the still copy (small avatars, the most asked for) first; one failed copy no longer stops the rest
    // (before, an error on a400 left s240 unmade: ~143k failed avatar requests a day); copies already there are not
    // made again (the owner's browser asks once more when one is missing, ThumbFallback).
    const folder = path.slice(0, path.indexOf("/"));
    const base = path.slice(path.indexOf("/") + 1);
    const { data: listed } = await supabase.storage.from(BUCKET).list(folder, { search: base, limit: 20 });
    const have = new Set((listed ?? []).map(o => `${folder}/${o.name}`));
    const todo = [...variantsToMake(path)].sort((a, b) => Number(a.anim) - Number(b.anim)).filter(v => !have.has(v.name));
    if (!todo.length) return NextResponse.json({ made: 0 });
    const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !blob) return NextResponse.json({ made: 0 });
    const input = Buffer.from(await blob.arrayBuffer());
    if (input.length > 25 * 1024 * 1024) return NextResponse.json({ made: 0 });
    let made = 0;
    let lastErr: string | undefined;
    for (const v of todo) {
      const out = await renderThumb(input, v.w, v.anim);
      // Only copies lighter than the original are kept (otherwise the app uses the original).
      if (out.length >= input.length) continue;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(v.name, out, {
        upsert: false, contentType: "image/webp", cacheControl: "31536000",
      });
      if (upErr && !/exists|duplicate/i.test(upErr.message)) { lastErr = upErr.message; continue; }
      made++;
    }
    if (lastErr) return NextResponse.json({ made, error: lastErr });
    return NextResponse.json({ made });
  } catch (e) {
    console.error("[media-thumbs]", e);
    return NextResponse.json({ made: 0 });
  }
}
