import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { activityApi } from "@/lib/api/activity";

// 2026-11-30: the logic lives in src/lib/api/activity.ts; the browser runs it straight against Supabase (directApi.ts)
// and only falls back to this route.
export async function GET() {
  const r = await activityApi(await createClient());
  return NextResponse.json(r.body, { status: r.status, headers: { "Cache-Control": "private, no-store" } });
}
