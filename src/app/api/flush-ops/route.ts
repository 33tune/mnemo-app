import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { validStamp } from "@/lib/opStamp";

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await sessionUser(supabase);
  if (!user) return new Response(null, { status: 401 });

  let body: { canvas_type: string; op: unknown; created_at?: unknown }[] | null = null;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }

  if (!body?.length) return new Response(null, { status: 204 });

  const { error } = await supabase.from("canvas_ops").insert(
    body.map(({ canvas_type, op, created_at }) => {
      // Keep the client's stamp (it orders this batch after the earlier ones, see lib/opStamp).
      const at = validStamp(created_at);
      return { user_id: user.id, canvas_type, op, ...(at ? { created_at: at } : {}) };
    })
  );

  if (error) console.error("[FLUSH-OPS ERROR]", error);

  return new Response(null, { status: 204 });
}
