import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { wallApi } from "@/lib/api/wall";

// 2026-11-30: the logic lives in src/lib/api/wall.ts; the browser runs it straight against Supabase (directApi.ts)
// and only falls back to this route.
export async function GET(req: Request) {
  const r = await wallApi(await createClient(), new URL(req.url).searchParams);
  return NextResponse.json(r.body, { status: r.status, headers: { "Cache-Control": "private, no-store" } });
}
