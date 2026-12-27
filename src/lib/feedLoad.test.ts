/** El Feed de quien ya vio todo lo nuevo, con una base de mentira: recargar trae otros posts, y una charla vuelve solo si alguien comenta. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadFeed } from "@/lib/feedLoad";
import { addSeen, type SeenPosts } from "@/lib/feedSeen";
type Row = { id: string; author_user_id: string; profile_user_id: string; parent_id: string | null; body: string; created_at: string };
const now = Date.now(), H = 3.6e6;
const posts: Row[] = Array.from({ length: 1400 }, (_, i) => ({ id: `p${i}`, author_user_id: `u${i % 300}`, profile_user_id: `u${i % 300}`, parent_id: null, body: `x${i}`, created_at: new Date(now - i * H / 14).toISOString() }));
const says: Row[] = [];
const say = (p: string, who: string, h: number) => says.push({ id: `r${says.length}`, author_user_id: who, profile_user_id: "w", parent_id: p, body: "r", created_at: new Date(now - h * H).toISOString() });
for (let i = 0; i < 9; i++) say("p107", `v${i % 6}`, 1.8 + i * 0.4);
const db = { rpc: (n: string, a: { ids?: string[] }) => { const data = n === "post_stats" ? (a.ids ?? []).map(id => ({ id, likes: 0, replies: says.filter(s => s.parent_id === id).length, reposts: 0, liked: false, reposted: false })) : []; return Promise.resolve({ data, error: null }); },
  from: (t: string) => { let l: Record<string, unknown>[] = t === "comments" ? [...posts, ...says] : []; const q: Record<string, unknown> = {};
    const f = (g: (r: Record<string, unknown>) => boolean) => { l = l.filter(g); return q; };
    Object.assign(q, { select: () => q, eq: (k: string, v: unknown) => f(r => r[k] === v), is: (k: string, v: unknown) => f(r => (r[k] ?? null) === v), in: (k: string, v: unknown[]) => f(r => v.includes(r[k])), lt: (k: string, v: string) => f(r => String(r[k]) < v), gt: (k: string, v: string) => f(r => String(r[k]) > v), or: () => q, not: (k: string) => f(r => (r[k] ?? null) !== null),
      order: (k: string) => { if (k === "created_at") l = [...l].sort((a, b) => String(b[k]).localeCompare(String(a[k]))); return q; }, limit: (n: number) => { l = l.slice(0, n); return q; }, maybeSingle: () => Promise.resolve({ data: l[0] ?? null }),
      then: (ok: (x: unknown) => unknown) => Promise.resolve({ data: l, count: 0, error: null }).then(ok) }); return q; } };
test("diez recargas sin repetir un post", async () => {
  let seen: SeenPosts = new Map(); const total = new Set<string>(); let p107 = 0;
  for (let i = 0; i < 10; i++) {
    const pg = await loadFeed(db as never, "yo", null, 0.5, true, [], [], null, seen);
    const l = pg.suggested.map(s => s.post), ids = l.map(p => p.id);
    for (const x of ids) { if (x === "p107") p107++; else assert.ok(!total.has(x)); total.add(x); }
    assert.ok(l.length >= 12); seen = addSeen(seen, l.map(p => p.id));
  }
  assert.equal(p107, 1);
  seen.set("p107", { at: now - H, n: 1 }); say("p107", "nuevo", 0.01);
  const pg = await loadFeed(db as never, "yo", null, 0.5, true, [], [], null, seen);
  assert.ok(pg.suggested.some(s => s.post.id === "p107"));
});
