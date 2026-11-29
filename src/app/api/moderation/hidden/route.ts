import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Moderador de imágenes (2026-11-29): the files every page shows blurred / not at all (moderation_hidden).
// Public and tiny; shared cache for 30 s so a new decision reaches everyone within a minute.
export async function GET() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc("moderation_hidden");
  if (error) return NextResponse.json({ files: [] }, { headers: { "Cache-Control": "public, s-maxage=10" } });
  return NextResponse.json({ files: data ?? [] }, { headers: { "Cache-Control": "public, max-age=20, s-maxage=30, stale-while-revalidate=60" } });
}
