/**
 * POST /api/creem/checkout { plan: "premium" | "pro" } → { url } (Creem test o real, según NEXT_PUBLIC_PAYMENTS).
 * El checkout se arma acá, en el servidor: sesión verificada con Supabase, cuenta en la lista de permitidos, Premium
 * antes que Pro (creem_test_status() / creem_status(); en el real, sin Pro vigente de Paddle ni del puente). "premium" es el bundle (Premium + 30 días de Pro, con el código de descuento)
 * si la cuenta nunca tuvo prueba ni suscripción; si no, Premium solo. El navegador solo recibe la URL.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { creemConfig, creemPost } from "@/lib/creemServer";
import { checkoutBody, isCreemPlan, planBlock, readStatus, safeOrigin } from "@/lib/creemCore";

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

  const r = await creemPost(cfg, "/v1/checkouts", checkoutBody({
    plan, env: cfg.env, status, userId: user.id, email: user.email ?? null, products: cfg.products, origin, requestId: crypto.randomUUID(),
  }));
  const url = typeof r.data?.checkout_url === "string" ? r.data.checkout_url : null;
  if (!r.ok || !url || !url.startsWith("https://")) {
    console.error("creem checkout", r.status, r.data?.message ?? r.data?.error ?? "");
    return fail("creem", 502);
  }
  return NextResponse.json({ url }, { headers: NO_STORE });
}
