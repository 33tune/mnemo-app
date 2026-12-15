/**
 * POST /api/creem/portal → { url } (Creem test o real). El portal de cliente de Creem: ahí se cancela Pro o se cambia
 * la tarjeta. Solo para la cuenta que lo pide (creem_test_my_customer() / creem_my_customer() leen su propio customer_id).
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { creemConfig, creemPost } from "@/lib/creemServer";

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function POST() {
  const cfg = creemConfig();
  if (!cfg) return fail("not_found", 404);

  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail("login", 401);

  const { data: customer, error } = await sb.rpc(cfg.rpc.customer);
  if (error) return fail("status", 502);
  if (typeof customer !== "string" || !customer) return fail("no_customer", 404);

  const r = await creemPost(cfg, "/v1/customers/billing", { customer_id: customer });
  const url = typeof r.data?.customer_portal_link === "string" ? r.data.customer_portal_link : null;
  if (!r.ok || !url || !url.startsWith("https://")) {
    console.error("creem portal", r.status, r.data?.message ?? "");
    return fail("creem", 502);
  }
  return NextResponse.json({ url }, { headers: NO_STORE });
}
