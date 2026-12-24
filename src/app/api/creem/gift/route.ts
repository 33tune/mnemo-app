/**
 * POST /api/creem/gift { to?: "@handle", message?: string } → { url } (Navidad, 2026-12-24): el checkout de un Premium de
 * regalo. Todo se decide acá: sesión verificada, el @ existe y puede recibirlo (premium_gift_to), y el producto de Creem cobra lo
 * que se muestra. Sin @ el regalo es un link. Interruptor: GIFT_READY (src/lib/premiumGift.ts).
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { creemConfig, creemGet, creemPost } from "@/lib/creemServer";
import { safeOrigin } from "@/lib/creemCore";
import { GIFT_ON, cleanGiftHandle, cleanGiftMsg, giftCheckoutBody, giftProductOk } from "@/lib/premiumGift";

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function POST(req: NextRequest) {
  const cfg = creemConfig();
  if (!cfg || cfg.env !== "live" || !GIFT_ON) return fail("not_found", 404);
  const body = await req.json().catch(() => null) as { to?: unknown; message?: unknown } | null;
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail("login", 401);

  let to: string | null = null;
  const handle = cleanGiftHandle(body?.to);
  if (handle) {
    const { data, error } = await sb.rpc("premium_gift_to", { p_handle: handle });
    if (error) return fail("status", 502);
    const r = data as { user_id?: string; error?: string } | null;
    if (!r?.user_id) return fail(r?.error ?? "no_user", 409);
    to = r.user_id;
  }
  const origin = safeOrigin(req.nextUrl.origin);
  if (!origin) return fail("origin", 400);

  const p = await creemGet(cfg, `/v1/products/${encodeURIComponent(cfg.products.premium)}`).catch(() => null);
  if (!p?.ok || !giftProductOk(p.data)) {
    console.error("creem gift no verificado", p?.status ?? "fetch", p?.data?.price ?? null, p?.data?.billing_type ?? null);
    return fail("creem", 502);
  }
  const r = await creemPost(cfg, "/v1/checkouts", giftCheckoutBody({ product: cfg.products.premium, userId: user.id, email: user.email ?? null, to, message: cleanGiftMsg(body?.message), origin, ref: crypto.randomUUID() }));
  const url = typeof r.data?.checkout_url === "string" ? r.data.checkout_url : null;
  if (!r.ok || !url || !url.startsWith("https://")) {
    console.error("creem gift", r.status, r.data?.message ?? r.data?.error ?? "");
    return fail("creem", 502);
  }
  return NextResponse.json({ url }, { headers: NO_STORE });
}
