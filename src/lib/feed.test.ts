import { test } from "node:test";
import assert from "node:assert/strict";
import { groupFeed, withSuggested, discoveryEvery, alternateKinds, mergeByDate, spreadSuggested, capPerActor, amongPosts, pickOlder, pickTalks, type OlderRow, type TalkRow, type FeedItem, type SuggestedPost } from "./feed";
import { addSeen, nothingNew, parseSeen } from "./feedSeen";
import type { PostAuthor, WallPost } from "./wall";

const who = (id: string): PostAuthor => ({ id, handle: id, name: id, photo: null, pfpRadius: "50%", bg: "#000", nameColor: "#fff" });
const T0 = Date.parse("2026-11-28T12:00:00Z");
const at = (min: number) => new Date(T0 - min * 60_000).toISOString();
const rr = (actor: string, min: number, key: string): FeedItem => ({ kind: "repost_resource", at: at(min), actor: who(actor), resource: { ownerId: "o", ownerHandle: "o", key, src: `https://x/${key}.png` } });
const post = (id: string, actor: string, min: number): FeedItem => ({ kind: "post", at: at(min), actor: who(actor), post: { id } as WallPost });

test("groups a person's picture reposts made close together, even with others in between", () => {
  const e = groupFeed([rr("luna", 0, "a"), post("p1", "kiro", 2), rr("luna", 5, "b"), rr("luna", 20, "c"), rr("luna", 90, "d"), rr("kiro", 91, "e")]);
  assert.deepEqual(e.map(x => x.type), ["group", "item", "group", "group"]);
  const first = e[0]; assert.ok(first.type === "group" && first.resources.length === 3);
  const late = e[2]; assert.ok(late.type === "group" && late.resources.length === 1 && late.actor.id === "luna");
});

test("sprinkles suggestions every 6 entries, never one already in the feed", () => {
  const items = Array.from({ length: 13 }, (_, i) => post(`p${i}`, "kiro", i));
  const s = (id: string): SuggestedPost => ({ post: { id } as WallPost, likedByFavs: 0 });
  const out = withSuggested(groupFeed(items), [s("p3"), s("x1"), s("x2")]);
  assert.deepEqual(out.filter(e => e.type === "suggested").map(e => e.key), ["s:x1", "s:x2"]);
  assert.equal(out[6].type, "suggested");
  assert.equal(withSuggested(groupFeed(items.slice(0, 3)), [s("x1")])[2].type, "suggested");
  assert.deepEqual(withSuggested([], [s("x1"), s("x2")]).map(e => e.key), ["s:x1", "s:x2"]);
});

test("new stickers of a person group apart from their reposts", () => {
  const nr = (actor: string, min: number, key: string): FeedItem => ({ ...rr(actor, min, key), kind: "new_resource" });
  const e = groupFeed([nr("luna", 0, "a"), rr("luna", 1, "b"), nr("luna", 2, "c")]);
  assert.deepEqual(e.map(x => (x.type === "group" ? `${x.verb}:${x.resources.length}` : x.type)), ["added:2", "repost:1"]);
});

test("discovery is denser with few favorites and alternates rising / fresh", () => {
  assert.equal(discoveryEvery(0), 1); assert.equal(discoveryEvery(20), 1);
  const s = (id: string, kind: "fresh" | "rising"): SuggestedPost => ({ post: { id } as WallPost, likedByFavs: 0, kind });
  assert.deepEqual(alternateKinds([s("f1", "fresh"), s("f2", "fresh"), s("r1", "rising")]).map(x => x.post.id), ["r1", "f1", "f2"]);
});

test("discovery posts join the Feed by date, the newest first", () => {
  const items = [post("p0", "kiro", 0), post("p1", "kiro", 60), post("p2", "kiro", 120), post("p3", "kiro", 180)];
  const s = (id: string, min: number): SuggestedPost => ({ post: { id, createdAt: at(min) } as WallPost, likedByFavs: 0, kind: "fresh" });
  const out = mergeByDate(groupFeed(items), [s("x1", 30), s("x2", 500)], 2);
  assert.deepEqual(out.map(e => (e.type === "suggested" ? e.s.post.id : e.type === "item" ? e.item.post!.id : "")), ["p0", "x1", "p1", "p2", "p3", "x2"]);
});

import { viewKeys as vk } from "./feed";
test("viewKeys: keys match the database format (feed view cap)", () => {
  const actor = { id: "a1", handle: "x" } as never;
  assert.deepEqual(vk({ type: "suggested", key: "s", s: { post: { id: "p1" } as never, likedByFavs: 0 } }), ["p:p1"]);
  assert.deepEqual(vk({ type: "item", key: "i", item: { kind: "repost_post", at: "", actor, post: { id: "p2" } as never } }), ["rp:a1:p2"]);
  assert.deepEqual(vk({ type: "group", key: "g", actor, at: "", verb: "repost", resources: [{ ownerId: "o", ownerHandle: "", key: "st:k", src: "" }] }), ["rr:a1:o:st:k"]);
  assert.deepEqual(vk({ type: "group", key: "g", actor, at: "", verb: "added", resources: [{ ownerId: "o", ownerHandle: "", key: "im:k", src: "" }] }), ["nr:o:im:k"]);
});

import { collapseFeed, repostersLine } from "./feed";
test("collapseFeed: a post reposted by many people takes one place", () => {
  const a = (id: string) => ({ id, handle: id }) as never;
  const post = { id: "P" } as never;
  const it = (kind: "post" | "repost_post", who: string, at: string) => ({ type: "item" as const, key: kind + who, item: { kind, at, actor: a(who), post } });
  const out = collapseFeed([it("repost_post", "b", "3"), it("repost_post", "c", "2"), it("post", "me", "1"), it("repost_post", "b", "0")]);
  assert.equal(out.length, 1);
  assert.deepEqual((out[0] as { reposters: { id: string }[] }).reposters.map(x => x.id), ["b", "c"]);
  assert.equal(repostersLine([a("b"), a("c"), a("d"), a("e")]), "@b, @c y 2 más repostearon");
  const g = (who: string) => ({ type: "group" as const, key: "g" + who, actor: a(who), at: "1", verb: "repost" as const, resources: [{ ownerId: "o", ownerHandle: "o", key: "st:1", src: "" }] });
  const out2 = collapseFeed([g("x"), g("y")]);
  assert.equal(out2.length, 1);
  assert.deepEqual((out2[0] as { also: { id: string }[] }).also.map(x => x.id), ["y"]);
});

test("spreadSuggested: discovery spread through a later page, alone when favorites are over", () => {
  const s = (id: string): SuggestedPost => ({ post: { id } as WallPost, likedByFavs: 0, kind: "fresh" });
  const items = ["a", "b", "c", "d", "e", "f"].map((id, i) => post(id, "kiro", i));
  const out = spreadSuggested(groupFeed(items), [s("x"), s("y")], 3);
  assert.deepEqual(out.map(e => e.key.startsWith("s:") ? e.key : "i"), ["i", "i", "i", "s:x", "i", "i", "i", "s:y"]);
  assert.deepEqual(spreadSuggested([], [s("x"), s("y")], 3).map(e => e.key), ["s:x", "s:y"]);
  assert.equal(spreadSuggested(groupFeed(items.slice(0, 1)), [s("a")], 3).length, 1);
});

test("capPerActor: two places per person, a picture block takes one place", () => {
  const r = (actor: string, kind = "post") => ({ actor, kind });
  const rows = [r("a"), r("a"), r("a"), r("b"), r("a", "pic"), r("b", "pic"), r("b", "pic"), r("b")];
  const out = capPerActor(rows, 2, x => (x.kind === "pic" ? `pic:${x.actor}` : null));
  assert.deepEqual(out.map(x => x.actor + x.kind), ["apost", "apost", "bpost", "bpic", "bpic"]);
});

test("cuando no queda nada nuevo, el Feed sigue con posts de antes", () => {
  const row = (i: number, a = `u${i}`, wall = a): OlderRow => ({ id: `p${i}`, author_user_id: a, profile_user_id: wall, created_at: at(i) });
  const rows = [row(0, "yo"), row(1), row(2, "u1"), row(3, "u1"), row(4, "u4", "otro"), row(5), ...Array.from({ length: 40 }, (_, i) => row(10 + i))];
  const o = { me: "yo", not: new Set(["p5"]), now: T0 }, out = pickOlder(rows, new Map(), o);
  assert.equal(new Set(out).size, 24);
  for (const no of ["p0", "p4", "p5"]) assert.ok(!out.includes(no)); // Ni míos, ni en muros ajenos, ni uno que ya vi.
  assert.deepEqual(out, [...out].sort((a, b) => +a.slice(1) - +b.slice(1))); // Lo más nuevo primero.
  assert.equal(pickOlder([row(1), row(2, "u1"), row(3, "u1")], new Map(), { ...o, not: new Set() }).length, 2);
  let hot = 0, cold = 0;
  for (let i = 0; i < 300; i++) { const few = pickOlder(rows, new Map([["p20", 30]]), { ...o, n: 5 }); if (few.includes("p20")) hot++; if (few.includes("p21")) cold++; }
  assert.ok(hot > cold * 2, `${hot} / ${cold}`); // Los comentados salen más.
  assert.deepEqual(amongPosts(["a", "b", "c", "d"], ["x", "y"]), ["a", "b", "c", "x", "d", "y"]); // Las charlas, entre los posts.
});

test("una discusión vuelve solo mientras la gente siga comentando", () => {
  const rows = ["viva", "vieja", "sola", "mia", "dos"].map((id, i): OlderRow => ({ id, author_user_id: id === "mia" ? "yo" : `a${i}`, profile_user_id: id === "mia" ? "yo" : `a${i}`, created_at: at(600) }));
  const say = (p: string, who: string, min: number): TalkRow => ({ parent_id: p, author_user_id: who, created_at: at(min) });
  const answers = [
    ...["x", "y", "z", "w", "v"].map((u, i) => say("viva", u, i * 10)),
    say("vieja", "x", 185), say("vieja", "y", 200), // Hace más de 3 horas que nadie escribe: no vuelve.
    say("sola", "x", 5), say("sola", "x", 6), say("sola", "yo", 7), // Una sola persona hablando (y yo) no es una discusión.
    say("mia", "x", 5), say("mia", "y", 6), say("dos", "x", 120), say("dos", "y", 130),
  ];
  const go = (not = new Set<string>()) => pickTalks(rows, answers, { me: "yo", not, now: T0, rnd: () => 0.5 });
  assert.deepEqual(go(), ["viva", "dos"]);
  assert.deepEqual(go(new Set(["viva"])), ["dos"]);
});

test("un post visto no vuelve al recargar, salvo que haya respuestas nuevas", () => {
  const seen = addSeen(parseSeen(null), [{ id: "a", replies: 9 }, { id: "b", replies: 0 }]);
  assert.ok(nothingNew(seen, "a", 9)); assert.ok(!nothingNew(seen, "a", 10)); assert.ok(!nothingNew(seen, "c", 9));
  assert.ok(nothingNew(addSeen(seen, [{ id: "a", replies: 10 }]), "a", 10));
  assert.deepEqual([...parseSeen(JSON.stringify([...seen]))], [...seen]);
  assert.equal(parseSeen('{"roto":1}').size, 0);
  const many = addSeen(seen, Array.from({ length: 2000 }, (_, i) => ({ id: `n${i}`, replies: 0 })));
  assert.equal(many.size, 1500); assert.ok(many.has("n1999") && !many.has("a"));
});
