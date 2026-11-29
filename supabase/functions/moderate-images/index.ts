// Moderador de imágenes (2026-11-29, migration 20261129000000). pg_cron calls this every 30 s with the secret from
// Vault. It takes the newest unchecked pictures of the bucket, asks OpenAI's free moderation model
// (omni-moderation-latest) about a small copy of each, and lets the database apply the rules (moderation_record):
// blur, delete, warn or ban. Files the database says to remove are deleted here through the Storage API.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { removesFile, verdictOf, type Scores } from "./verdict.ts";

const SITE = "https://www.myland.lol";
// Its stored thumbnails (migration 20261129010000, src/lib/thumbVariants.ts) go with a deleted picture.
const variantsOf = (n: string) => [
  ...[160, 240, 400, 640, 960, 1280].map(w => `${n}.v1a${w}.webp`), ...[160, 240].map(w => `${n}.v1s${w}.webp`)];
const BUCKET = "canvas-assets";

Deno.serve(async (req) => {
  const secret = req.headers.get("x-mod-secret") ?? "";
  if (req.method !== "POST" || secret.length < 32) return new Response("forbidden", { status: 403 });
  const base = Deno.env.get("SUPABASE_URL")!;
  const sb = createClient(base, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const key = Deno.env.get("OPENAI_API_KEY") ?? "";

  // What the admin decided to delete in Reportes.
  const { data: toDel, error: delErr } = await sb.rpc("moderation_to_delete", { p_secret: secret });
  if (delErr) return new Response("forbidden", { status: 403 });
  if (toDel?.length) await sb.storage.from(BUCKET).remove((toDel as string[]).flatMap(n => [n, ...variantsOf(n)]));
  if (!key) return Response.json({ error: "no OPENAI_API_KEY" }, { status: 500 });

  const { data, error } = await sb.rpc("moderation_take", { p_secret: secret, p_limit: 24 });
  if (error) return new Response("forbidden", { status: 403 });
  const todo = (data ?? []) as { name: string; mimetype: string | null }[];
  const pub = (n: string) => `${base}/storage/v1/object/public/${BUCKET}/${n.split("/").map(encodeURIComponent).join("/")}`;

  let limited = false;
  const out: Record<string, number> = {};
  const one = async (it: { name: string; mimetype: string | null }) => {
    if (limited) return;
    const direct = pub(it.name);
    // The file straight from Supabase (no Vercel transfer); only if OpenAI can't read it (an animated GIF / WebP)
    // a still copy of its first frame from /api/thumb.
    let scores = it.mimetype === "image/gif" ? null : await moderate(key, direct);
    if (scores === "limited") { limited = true; return; }
    if (!scores) scores = await moderate(key, pub(`${it.name}.v1s240.webp`));
    if (scores === "limited") { limited = true; return; }
    if (!scores) scores = await moderate(key, `${SITE}/api/thumb?w=640&u=${encodeURIComponent(direct)}`);
    if (scores === "limited") { limited = true; return; }
    const verdict = scores ? verdictOf(scores) : "error";
    const { data: act } = await sb.rpc("moderation_record", { p_secret: secret, p_name: it.name, p_verdict: verdict, p_scores: scores || null });
    const action = String(act ?? "none");
    if (removesFile(action)) await sb.storage.from(BUCKET).remove([it.name, ...variantsOf(it.name)]);
    out[action] = (out[action] ?? 0) + 1;
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(one));
  return Response.json({ checked: todo.length, limited, ...out });
});

async function moderate(key: string, url: string): Promise<Scores | null | "limited"> {
  try {
    const r = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url } }] }),
      signal: AbortSignal.timeout(25000),
    });
    if (r.status === 429) return "limited";
    if (!r.ok) return null;
    const j = await r.json();
    return (j?.results?.[0]?.category_scores ?? null) as Scores | null;
  } catch {
    return null;
  }
}
