/** The whole text of a titled post (2026-12-26): a list only brings its title and how it starts (POST_COLS), so the Feed weighs what it always did. */
import { createClient } from "@/lib/supabase/client";

const texts = new Map<string, Promise<string | null>>();
/** Read when somebody opens it, once per visit (null = it could not be read; the next opening asks again). */
export function fullText(id: string): Promise<string | null> {
  let t = texts.get(id);
  if (!t) {
    t = Promise.resolve(createClient().from("comments").select("body").eq("id", id).maybeSingle()).then(({ data }) => (data as { body?: string } | null)?.body ?? null, () => null);
    texts.set(id, t);
    void t.then(v => { if (v === null) texts.delete(id); });
  }
  return t;
}
