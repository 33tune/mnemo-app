/**
 * POST /api/creem/checkout { plan: "premium" | "pro" | "founder" } → { url } (Creem test o real, según NEXT_PUBLIC_PAYMENTS).
 * El checkout se arma acá, en el servidor: sesión verificada con Supabase, cuenta en la lista de permitidos, Premium
 * antes que Pro (creem_test_status() / creem_status(); en el real, sin Pro vigente de Paddle ni del puente). "premium" es el bundle (Premium + 30 días de Pro, con el código de descuento)
 * si la cuenta nunca tuvo prueba ni suscripción y el producto bundle en Creem tiene la prueba paga de 4,99 USD por 30 días
 * (se lee en cada checkout); si no, Premium solo. "founder" (2026-12-29) = la insignia de Fundador, pago único: una por cuenta (founder_status()) y
 * solo si el producto de Creem cobra 10 USD una vez. El navegador solo recibe la URL.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { creemConfig, creemGet, creemPost } from "@/lib/creemServer";
import { bundleProductOk, checkoutBody, founderProductOk, isCreemPlan, planBlock, readFounder, readStatus, safeOrigin, wantsBundle } from "@/lib/creemCore";

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function POST(req: NextRequest) {
  const cfg = creemConfig();
  if (!cfg) return fail("not_found", 404);

  const body = await req.json().catch(() => null) as { plan?: unknown } | null;
  const plan = body?.plan;
  if (!isCreemPlan(plan)) return fail("bad_plan", 400);

  const sb = await createClient();
  // getUser() valida el token con Supabase (no alcanza con leer la cookie).
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail("login", 401);

  const { data, error } = await sb.rpc(cfg.rpc.status);
  if (error) return fail("status", 502);
  const status = readStatus(data);
  const why = planBlock(plan, status);
  if (why) return fail(why, why === "not_allowed" ? 403 : 409);

  const origin = safeOrigin(req.nextUrl.origin);
  if (!origin) return fail("origin", 400);

  if (plan === "founder") {
    if (!cfg.products.founder) return fail("not_ready", 409);
    // Si la base todavía no sabe de Fundadores, no se cobra algo que no se puede dar.
    const f = await sb.rpc("founder_status");
    if (f.error || readFounder(f.data).next === null) return fail("status", 502);
    if (readFounder(f.data).mine !== null) return fail("already_founder", 409);
    const p = await creemGet(cfg, `/v1/products/${encodeURIComponent(cfg.products.founder)}`).catch(() => null);
    if (!p?.ok || !founderProductOk(p.data)) {
      console.error("creem fundador no verificado", p?.status ?? "fetch", p?.data?.price ?? null, p?.data?.billing_type ?? null);
      return fail("creem", 502);
    }
  }

  // 2026-12-16: antes del bundle, el producto en Creem tiene que cobrar 4,99 al empezar la prueba de 30 días. Si no
  // (prueba Free, otro precio o Creem no responde), Premium solo.
  let bundleVerified = false;
  if (wantsBundle({ plan, status, products: cfg.products })) {
    const p = await creemGet(cfg, `/v1/products/${encodeURIComponent(cfg.products.bundle!)}`).catch(() => null);
    bundleVerified = !!p?.ok && bundleProductOk(p.data);
    if (!bundleVerified) console.error("creem bundle no verificado", p?.status ?? "fetch", p?.data?.trial_price ?? null, p?.data?.trial_period_days ?? null);
  }

  const r = await creemPost(cfg, "/v1/checkouts", checkoutBody({
    plan, env: cfg.env, status, userId: user.id, email: user.email ?? null, products: cfg.products, origin, requestId: crypto.randomUUID(),
    bundleVerified,
  }));
  const url = typeof r.data?.checkout_url === "string" ? r.data.checkout_url : null;
  if (!r.ok || !url || !url.startsWith("https://")) {
    console.error("creem checkout", r.status, r.data?.message ?? r.data?.error ?? "");
    return fail("creem", 502);
  }
  return NextResponse.json({ url }, { headers: NO_STORE });
}
