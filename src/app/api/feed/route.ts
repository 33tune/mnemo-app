import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feedLoad";

// Feed (2026-11-25; v2 2026-11-28, now in Explorar): from the cards I keep in
// favorites — what they wrote on their own walls and what they reposted (posts
// and resources). Who favorites whom is not shown (2026-11-28).
const UUID = /^[0-9a-f-]{36}$/;
const ids = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(-max) : []);

// Feed como Twitter (2026-11-29): the community on EVERY page (the app sends what it already showed in this visit,
// `x` posts / `xa` people, so each page brings others), and the Feed goes on with it once my favorites run out
// (`fav: false`). Everything shows once (my_feed_v6); a seen post only comes back while it is a live discussion.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { before?: string | null; seed?: number; fav?: boolean; x?: unknown; xa?: unknown; old?: string | null };
  return feed(b.before ?? null, b.seed ?? null, b.fav !== false, ids(b.x, 300), ids(b.xa, 200), typeof b.old === "string" ? b.old : null);
}
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return feed(sp.get("before"), Number(sp.get("seed")), true, [], []);
}

async function feed(before: string | null, seedIn: number | null, favs0: boolean, exclude: string[], excludeActors: string[], old: string | null = null) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return NextResponse.json({ items: [] }, { status: 401 });
  return NextResponse.json(await loadFeed(supabase, session.user.id, before, seedIn, favs0, exclude, excludeActors, old), { headers: { "Cache-Control": "private, no-store" } });
}
