import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { meApi } from "@/lib/api/me";

// 2026-11-30: the logic lives in src/lib/api/me.ts; the browser runs it straight against Supabase (directApi.ts)
// and only falls back to this route.
export async function GET() {
  const r = await meApi(await createClient());
  return NextResponse.json(r.body, { status: r.status, headers: { "Cache-Control": "private, no-store" } });
}
