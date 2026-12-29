// Creem REAL → myLand (2026-12-16, rama creem-live). Separada de creem-webhook-test; paddle-webhook no se toca.
// Creem (modo live) › Developers › Webhooks → https://<proyecto>.supabase.co/functions/v1/creem-webhook
// APAGADA mientras falten sus secretos (responde 500 "not configured" y no toca la base).
// verify_jwt APAGADO: la autenticación es la firma `creem-signature` (HMAC-SHA256 del body crudo).
//
// Secretos (Supabase › Edge Functions › Secrets):
//   CREEM_WEBHOOK_SECRET    el secreto del webhook de Creem en modo LIVE
//   CREEM_PRODUCT_PREMIUM   prod_… del producto Premium (pago único) live
//   CREEM_PRODUCT_PRO       prod_… del producto Pro (mensual) live
//   CREEM_PRODUCT_BUNDLE    prod_… del bundle live: Premium + 30 días de Pro (suscripción con prueba paga)
//
// Solo acepta mode = prod (rechaza test / sandbox / local). La base (creem_apply) hace el resto en una transacción:
// idempotencia por evento, orden, transacción y reembolso, eventos desordenados, Pro y Premium (sin lista de permitidos).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { FOUNDER_PRODUCT, normalize, verifySignature } from "./core.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const secret = Deno.env.get("CREEM_WEBHOOK_SECRET") ?? "";
  const products = {
    premium: Deno.env.get("CREEM_PRODUCT_PREMIUM") ?? "",
    pro: Deno.env.get("CREEM_PRODUCT_PRO") ?? "",
    bundle: Deno.env.get("CREEM_PRODUCT_BUNDLE") ?? "",
    founder: FOUNDER_PRODUCT,
  };
  if (!secret || !products.premium || !products.pro || !products.bundle) return new Response("not configured", { status: 500 });

  const body = await req.text();
  if (!(await verifySignature(req.headers.get("creem-signature"), body, secret))) {
    return new Response("bad signature", { status: 401 });
  }

  const parsed = normalize(body, products);
  if (!parsed.ok) {
    // test u otro modo: se rechaza sin tocar la base, y queda en el log qué modo llegó.
    console.warn("creem-webhook rejected", parsed.reason, parsed.mode ?? "");
    return new Response(parsed.reason, { status: parsed.status });
  }

  let raw: unknown = null;
  try { raw = JSON.parse(body); } catch { /* ya validado en normalize */ }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Regalos de Premium (2026-12-24): su compra y su reembolso van a su propia función. Lo que no es un regalo sigue igual.
  if (parsed.n.kind === "gift" || parsed.n.refund) {
    const g = await sb.rpc("creem_gift_apply", { p_n: parsed.n, p_payload: raw });
    if (g.error) { console.error("creem_gift_apply", g.error.message); return new Response("db error", { status: 500 }); }
    if (g.data !== "not_gift") { console.log("creem-webhook", parsed.n.type, g.data); return Response.json({ ok: true, result: g.data }); }
  }
  // Fundador (2026-12-29): su compra y su reembolso, igual que los regalos, en su propia función.
  if (parsed.n.kind === "founder" || parsed.n.refund) {
    const f = await sb.rpc("creem_founder_apply", { p_n: parsed.n, p_payload: raw });
    if (f.error) { console.error("creem_founder_apply", f.error.message); return new Response("db error", { status: 500 }); }
    if (f.data !== "not_founder") { console.log("creem-webhook", parsed.n.type, f.data); return Response.json({ ok: true, result: f.data }); }
  }
  const { data, error } = await sb.rpc("creem_apply", { p_n: parsed.n, p_payload: raw });
  // Error de la base → 500 para que Creem reintente.
  if (error) { console.error("creem_apply", error.message); return new Response("db error", { status: 500 }); }
  console.log("creem-webhook", parsed.n.type, parsed.n.mode, data);
  return Response.json({ ok: true, result: data });
});
