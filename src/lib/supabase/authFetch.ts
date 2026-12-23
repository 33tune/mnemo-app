/**
 * fetch for the browser's Supabase client (2026-12-23, "se me cierra la sesión"). Two things, only for the call that
 * renews the session (`/auth/v1/token?grant_type=refresh_token`); everything else passes untouched:
 *
 *  1. "Too many requests" (429) is not a logout. auth-js deletes the session on any error it does not consider
 *     temporary, and 429 is not on its list; phones behind a shared mobile IP got it and were logged out. It is
 *     answered as 503, which auth-js retries keeping the session.
 *  2. A phone whose clock runs ahead takes every new session for an expired one and renews it on every call (one did
 *     406 in a day, which leads to 1). Renewing a token that was issued a moment ago gives back that same answer.
 */
type Fetch = typeof fetch;

export function makeAuthFetch(base: Fetch, now: () => number = () => performance.now()): Fetch {
  let last: { token: string; body: string; until: number } | null = null;
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!/\/auth\/v1\/token\?(.*&)?grant_type=refresh_token/.test(url)) return base(input, init);
    let token = "";
    try { token = String((JSON.parse(String(init?.body)) as { refresh_token?: string }).refresh_token ?? ""); } catch { /* not ours */ }
    if (last && token && last.token === token && now() < last.until) {
      return new Response(last.body, { status: 200, headers: { "Content-Type": "application/json" } });
    }
    const res = await base(input, init);
    if (res.status === 429) {
      return new Response(JSON.stringify({ message: "rate limited, retry" }), { status: 503, headers: { "Content-Type": "application/json" } });
    }
    if (res.ok) {
      try {
        const body = await res.clone().text();
        const s = JSON.parse(body) as { refresh_token?: string; expires_in?: number };
        // Half its life at most: always still valid when it is handed out again.
        if (s.refresh_token) last = { token: s.refresh_token, body, until: now() + Math.min(30 * 60, (s.expires_in ?? 0) / 2) * 1000 };
      } catch { /* the answer goes through as it came */ }
    }
    return res;
  };
}
