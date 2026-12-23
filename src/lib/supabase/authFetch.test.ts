import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { makeAuthFetch } from "./authFetch";

const URL_ = "https://x.supabase.co/auth/v1/token?grant_type=refresh_token";
const ask = (f: typeof fetch, token: string) => f(URL_, { method: "POST", body: JSON.stringify({ refresh_token: token }) });
const jwt = (exp: number) => `${btoa('{"alg":"HS256","typ":"JWT"}')}.${btoa(JSON.stringify({ exp, sub: "u" }))}.c2ln`.replace(/=/g, "");

test("a 429 renewing the session is answered as temporary; other calls pass untouched", async () => {
  const f = makeAuthFetch(async () => new Response("{}", { status: 429 }));
  assert.equal((await ask(f, "a")).status, 503);
  assert.equal((await f("https://x.supabase.co/auth/v1/token?grant_type=password", { method: "POST" })).status, 429);
  assert.equal((await f("https://x.supabase.co/rest/v1/rpc/x")).status, 429);
});

test("renewing a token issued a moment ago gives the same answer without asking again; later it asks", async () => {
  let calls = 0, t = 0;
  const f = makeAuthFetch(async () => { calls++; return Response.json({ refresh_token: `r${calls}`, expires_in: 3600 }); }, () => t);
  await ask(f, "r0");
  assert.equal(((await (await ask(f, "r1")).json()) as { refresh_token: string }).refresh_token, "r1");
  assert.equal(calls, 1);
  await ask(f, "other"); assert.equal(calls, 2, "another token always asks");
  t = 31 * 60_000;
  await ask(f, "r2"); assert.equal(calls, 3);
});

test("with the real client, a 429 does not delete the saved session", async () => {
  const store = new Map<string, string>();
  const past = Math.floor(Date.now() / 1000) - 60;
  store.set("k", JSON.stringify({ access_token: jwt(past), refresh_token: "r0", expires_at: past, expires_in: 3600, token_type: "bearer", user: { id: "u" } }));
  let calls = 0;
  const base = (async () => {
    calls++;
    if (calls === 1) return new Response(JSON.stringify({ code: 429, error_code: "over_request_rate_limit", msg: "limit" }), { status: 429 });
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return Response.json({ access_token: jwt(exp), refresh_token: "r1", expires_at: exp, expires_in: 3600, token_type: "bearer", user: { id: "u" } });
  }) as typeof fetch;
  const sb = createClient("https://x.supabase.co", "k", {
    global: { fetch: makeAuthFetch(base) },
    auth: { storageKey: "k", autoRefreshToken: false, storage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: k => { store.delete(k); } } },
  });
  const { data } = await sb.auth.getSession();
  assert.equal(data.session?.refresh_token, "r1");
  assert.ok(store.has("k"));
});
