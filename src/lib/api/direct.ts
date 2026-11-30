import { createClient } from "@/lib/supabase/client";
import type { ApiResult } from "./result";

// 2026-11-30 (Vercel al mínimo, más rápido): the wall, replies, Avisos, "me" and Fragmentos are read straight from
// Supabase in the browser — the same code /api/* runs (src/lib/api/*), with the same session and the same RLS. Only if
// that throws does it fall back to the route. Answers like the old `fetch(...).json()` helpers: null when not ok.
type Handler = (sp: URLSearchParams) => Promise<ApiResult>;
const handlers: Record<string, () => Promise<Handler>> = {
  "/api/wall": async () => { const m = await import("./wall"); return sp => m.wallApi(createClient(), sp); },
  "/api/activity": async () => { const m = await import("./activity"); return () => m.activityApi(createClient()); },
  "/api/me": async () => { const m = await import("./me"); return () => m.meApi(createClient()); },
  "/api/resources": async () => { const m = await import("./resources"); return sp => m.resourcesApi(createClient(), sp); },
};

export async function apiJson<T>(url: string): Promise<T | null> {
  const u = new URL(url, "http://local");
  const h = handlers[u.pathname];
  if (h) {
    try {
      const r = await (await h())(u.searchParams);
      return r.status === 200 ? (r.body as T) : null;
    } catch { /* the route below */ }
  }
  const r = await fetch(url, { cache: "no-store" }).catch(() => null);
  return r?.ok ? ((await r.json()) as T) : null;
}
