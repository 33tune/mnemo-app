// Imágenes de los posts (2026-12-27): el navegador las sube directo a Cloudflare R2; acá solo se da el permiso y se revisan ANTES de que
// un post las pueda usar. Los archivos no pasan por acá (ni por Supabase ni por Vercel): se leen sus primeros bytes y OpenAI los ve en R2.
//   { action: "start", ext, big, small }  → { id, put: { big, small }, headers }  (big / small = cuánto pesa cada copia)
//   { action: "check", id }               → { key, src }, o { error }: "rejected", "busy" (se puede volver a intentar), "bad_image"
//   { action: "clean" } + x-mod-secret    → pg_cron: borra los archivos que ya no usa ningún post
//   { action: "retry" } + x-mod-secret    → pg_cron: revisa las de los posts que quedaron esperando
// El post no espera a la revisión: entra escondido y post_image_done lo muestra o lo borra (20261228140000_post_images_wait.sql).
// Reglas (cuenta verificada, 20 por día…) en 20261227180000_post_images.sql. verify_jwt apagado: la sesión se revisa acá.
// Secretos: R2_ENDPOINT, R2_BUCKET, R2_KEY_ID, R2_SECRET, POST_IMAGES_URL, y OPENAI_API_KEY (ya cargado). Pasos: docs/imagenes-posts.md.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { COPIES, fits, imageHead, nameOf, type CopyName } from "./imageHead.ts";
import { presign, type Store } from "./s3.ts";
import { verdictOf, type Scores, type Verdict } from "./verdict.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const answer = (body: Record<string, unknown>) => Response.json(body, { headers: cors });
const no = (error: string) => answer({ error });

const env = (k: string) => Deno.env.get(k) ?? "";
const store: Store = { endpoint: env("R2_ENDPOINT"), bucket: env("R2_BUCKET"), keyId: env("R2_KEY_ID"), secret: env("R2_SECRET") };
const SITE = env("POST_IMAGES_URL").replace(/\/$/, "");
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };
const BOTH: CopyName[] = ["big", "small"];
// A week in each browser; an hour in Cloudflare's copies, so a deleted picture stops being served soon.
const CACHE = "public, max-age=604800, s-maxage=3600";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What the database says, without the rest of the message. */
const codeOf = (m: string) => ["verify_required", "image_limit", "image_paused", "unavailable"].find(c => m.includes(c)) ?? "failed";

async function start(user: string, b: Record<string, unknown>) {
  const ext = String(b.ext ?? "");
  const size = (c: CopyName) => (Number.isInteger(b[c]) && (b[c] as number) > 0 && (b[c] as number) <= COPIES[c].bytes ? (b[c] as number) : 0);
  if (!TYPES[ext] || !size("big") || !size("small")) return no("bad_image");
  const { data: id, error } = await sb.rpc("post_image_start", { p_user: user, p_ext: ext, p_site: SITE });
  if (error || !id) return no(codeOf(error?.message ?? ""));
  // «If-None-Match: *» = it can be written once: what was checked is what stays.
  const headers = { "content-type": TYPES[ext], "cache-control": CACHE, "if-none-match": "*" };
  const [big, small] = await Promise.all(BOTH.map(c =>
    presign(store, { method: "PUT", key: nameOf(id, ext, c), headers: { ...headers, "content-length": String(size(c)) }, expires: 300 })));
  return answer({ id, put: { big, small }, headers, src: `${SITE}/${nameOf(id, ext, "big")}` });
}

const remove = async (id: string, ext: string) => {
  const done = await Promise.all(BOTH.map(async c => (await fetch(await presign(store, { method: "DELETE", key: nameOf(id, ext, c), expires: 60 }), { method: "DELETE" })).ok));
  return done.every(Boolean);
};

/** A refused picture is kept aside, in a private bucket, until the admin sees it (Admin › Imágenes, 20270102120000_moderation_hold.sql). */
async function keep(id: string, ext: string) {
  try {
    const r = await fetch(await presign(store, { method: "GET", key: nameOf(id, ext, "big"), expires: 60 }), { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`r2 ${r.status}`);
    const { error } = await sb.storage.from("moderation-hold").upload(`post/${id}.${ext}`, await r.arrayBuffer(), { contentType: TYPES[ext], upsert: true });
    if (error) throw error;
    await sb.rpc("post_image_kept", { p_id: id });
  } catch (e) { console.error("keep", String(e)); }
}

/** Is it the picture it says it is? Only its first bytes are read. */
async function sound(id: string, ext: string, copy: CopyName): Promise<boolean | null> {
  const r = await fetch(await presign(store, { method: "GET", key: nameOf(id, ext, copy), expires: 60 }), { headers: { Range: "bytes=0-65535" } });
  if (r.status === 404) return false;
  if (!r.ok) return null;
  const total = Number(r.headers.get("content-range")?.split("/")[1] ?? r.headers.get("content-length") ?? NaN);
  return fits(imageHead(new Uint8Array(await r.arrayBuffer())), ext, copy, total);
}

/** OpenAI's scores. When it is busy (429 / 5xx) it is asked again, each time a little later and never all at once, until `until`. */
async function look(url: string, until: number): Promise<Scores | null> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch("https://api.openai.com/v1/moderations", {
        method: "POST", headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url } }] }), signal: AbortSignal.timeout(15_000),
      });
      if (r.ok) return ((await r.json())?.results?.[0]?.category_scores ?? null) as Scores | null;
      console.warn("openai", r.status);
      if (r.status !== 429 && r.status < 500) return null;
    } catch (e) { console.warn("openai", String(e)); }
    const rest = Math.min(1000 * 2 ** i, 6000) * (0.7 + Math.random() * 0.6);
    if (Date.now() + rest > until) return null;
    await new Promise(f => setTimeout(f, rest));
  }
}

/** `patience`: how long OpenAI is insisted on when it is busy. */
async function check(user: string, id: string, patience = 25_000) {
  if (!UUID.test(id)) return no("bad_image");
  const { data, error } = await sb.rpc("post_image_claim", { p_user: user, p_id: id });
  const row = (data as { status: string; ext: string; src: string | null }[] | null)?.[0];
  if (error || !row) return no("failed");
  if (row.status === "ok") return answer({ key: `pi:${id}`, src: row.src });
  if (row.status !== "mine") return no(row.status === "no" ? "rejected" : "busy");
  const done = (p_status: string, p_verdict: string | null = null, p_scores: unknown = null, p_src: string | null = null) =>
    sb.rpc("post_image_done", { p_id: id, p_status, p_verdict, p_scores, p_src });
  const t0 = Date.now();
  try {
    const real = await Promise.all(BOTH.map(c => sound(id, row.ext, c)));
    if (real.includes(null)) { await done("new"); return no("busy"); }
    if (real.includes(false)) { await done("no", "bad_image"); await remove(id, row.ext); return no("bad_image"); }
    const t1 = Date.now();
    // Both copies: the light one is what the lists show.
    const scores = await Promise.all(BOTH.map(async c => look(await presign(store, { method: "GET", key: nameOf(id, row.ext, c), expires: 120 }), t0 + patience)));
    console.log("check", `files ${t1 - t0} ms, openai ${Date.now() - t1} ms`);
    if (scores.some(s => !s)) { await done("new"); return no("busy"); }
    const order: Verdict[] = ["ok", "doubt", "nude", "gore", "extreme"];
    const said = scores.map(s => verdictOf(s!)), worst = said.reduce((a, b) => (order.indexOf(b) > order.indexOf(a) ? b : a));
    const why = scores[said.indexOf(worst)];
    if (worst !== "ok") { await done("no", worst, why); await keep(id, row.ext); await remove(id, row.ext); return no("rejected"); }
    const src = `${SITE}/${nameOf(id, row.ext, "big")}`;
    const { error: e } = await done("ok", worst, why, src);
    return e ? no("busy") : answer({ key: `pi:${id}`, src });
  } catch (e) {
    console.error("check", String(e));
    await done("new");
    return no("busy");
  }
}

async function clean(secret: string) {
  const { data, error } = await sb.rpc("post_images_to_delete", { p_secret: secret });
  if (error) return new Response("forbidden", { status: 403 });
  const gone: string[] = [], list = (data ?? []) as { id: string; ext: string }[];
  for (let i = 0; i < list.length; i += 10) {
    await Promise.all(list.slice(i, i + 10).map(async x => { if (await remove(x.id, x.ext).catch(() => false)) gone.push(x.id); }));
  }
  if (gone.length) await sb.rpc("post_images_gone", { p_secret: secret, p_ids: gone });
  return Response.json({ found: list.length, deleted: gone.length });
}

async function retry(secret: string) {
  const { data, error } = await sb.rpc("post_images_waiting", { p_secret: secret });
  if (error) return new Response("forbidden", { status: 403 });
  const list = (data ?? []) as { id: string; user_id: string }[];
  for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(x => check(x.user_id, x.id, 3000)));
  return Response.json({ found: list.length });
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("method", { status: 405, headers: cors });
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    if (!store.endpoint || !store.keyId || !store.secret || !SITE) return no("off");
    if (b.action === "clean") return clean(req.headers.get("x-mod-secret") ?? "");
    if (b.action === "retry") return retry(req.headers.get("x-mod-secret") ?? "");
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
    const { data: { user } } = await sb.auth.getUser(jwt);
    if (!user) return no("not_signed_in");
    if (b.action === "start") return start(user.id, b);
    if (b.action === "check") return check(user.id, String(b.id ?? ""));
    return no("failed");
  } catch (e) {
    console.error("post-image", String(e));
    return no("failed");
  }
});
