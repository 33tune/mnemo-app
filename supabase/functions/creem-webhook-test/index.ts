// Creem (MODO TEST) → myLand (2026-12-15, rama creem-test). Edge function nueva; paddle-webhook no se toca.
// Creem (modo test) › Developers › Webhooks → https://<proyecto>.supabase.co/functions/v1/creem-webhook-test
// verify_jwt APAGADO: la autenticación es la firma `creem-signature` (HMAC-SHA256 del body crudo).
//
// Secretos (Supabase › Edge Functions › Secrets):
//   CREEM_TEST_WEBHOOK_SECRET    el secreto del webhook de Creem en modo test
//   CREEM_TEST_PRODUCT_PREMIUM   prod_… del producto Premium (pago único) de test
//   CREEM_TEST_PRODUCT_PRO       prod_… del producto Pro (mensual) de test
//   CREEM_TEST_PRODUCT_BUNDLE    prod_… del bundle: Premium + 30 días de Pro (suscripción con prueba paga)
//
// Solo acepta mode test / sandbox / local (rechaza prod). La base (creem_test_apply) hace el resto en una transacción:
// lista de permitidos obligatoria, idempotencia por evento, orden, transacción y reembolso, eventos desordenados,
// Pro y Premium. Cualquier cuenta que no esté en creem_test_allowlist queda 'not_allowed' y no se toca.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { normalize, verifySignature } from "./core.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const secret = Deno.env.get("CREEM_TEST_WEBHOOK_SECRET") ?? "";
  const products = {
    premium: Deno.env.get("CREEM_TEST_PRODUCT_PREMIUM") ?? "",
    pro: Deno.env.get("CREEM_TEST_PRODUCT_PRO") ?? "",
    bundle: Deno.env.get("CREEM_TEST_PRODUCT_BUNDLE") ?? "",
  };
  if (!secret || !products.premium || !products.pro) return new Response("not configured", { status: 500 });

  const body = await req.text();
  if (!(await verifySignature(req.headers.get("creem-signature"), body, secret))) {
    return new Response("bad signature", { status: 401 });
  }

  const parsed = normalize(body, products);
  if (!parsed.ok) {
    // "prod" u otro modo: se rechaza sin tocar la base, y queda en el log qué modo llegó.
    console.warn("creem-webhook-test rejected", parsed.reason, parsed.mode ?? "");
    return new Response(parsed.reason, { status: parsed.status });
  }

  let raw: unknown = null;
  try { raw = JSON.parse(body); } catch { /* ya validado en normalize */ }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await sb.rpc("creem_test_apply", { p_n: parsed.n, p_payload: raw });
  // Error de la base → 500 para que Creem reintente.
  if (error) { console.error("creem_test_apply", error.message); return new Response("db error", { status: 500 }); }
  console.log("creem-webhook-test", parsed.n.type, parsed.n.mode, data);
  return Response.json({ ok: true, result: data });
});
