/** Quién le interesa a cada uno, cómo ordena el Feed con eso, y las cards entre los posts (2026-12-28). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { chanceEvery, feel, firstViews, orderPage, pulseOf } from "./feedMix";
import { givesOf, isKnown, packTaste, parseOpens, tasteOf, topOf, unpackTaste } from "./feedTaste";
import { cardPlaces, pickCards, type CardRow } from "./feedCards";
import type { FeedItem, SuggestedPost } from "./feed";
import type { PostAuthor, WallPost } from "./wall";

const T0 = Date.parse("2026-12-28T12:00:00Z"), ago = (h: number) => new Date(T0 - h * 3.6e6).toISOString();
const P = (id: string, who: string, h: number, x: Partial<WallPost> = {}) => ({ id, author: { id: who, handle: who } as unknown as PostAuthor, wallOwner: who, parentId: null, createdAt: ago(h), likes: 1, replies: 0, reposts: 0, body: "un texto de largo normal", ...x }) as unknown as WallPost;
const sg = (post: WallPost): SuggestedPost => ({ post, likedByFavs: 0 }), entry = (p: WallPost) => ({ type: "suggested" as const, key: `s:${p.id}`, s: sg(p) });
const it = (p: WallPost): FeedItem => ({ kind: "post", at: p.createdAt, actor: p.author, post: p });
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const none = pulseOf([], "yo", T0);

test("los likes suman por persona y se apagan; lo mío y lo de hace más de un mes no cuentan", () => {
  const t = tasteOf([{ who: "a", at: ago(1), w: 1 }, { who: "a", at: ago(2), w: 1 }, { who: "b", at: ago(15 * 24), w: 1 }, { who: "c", at: ago(40 * 24), w: 5 }, { who: "yo", at: ago(1), w: 1 }, { who: null, at: ago(1), w: 1 }], ["f"], "yo", T0);
  assert.ok(t.score.get("a")! > 1.9 && Math.abs(t.score.get("b")! - 0.476) < 0.01);
  assert.deepEqual([...t.score.keys()], ["a", "b"]);
  assert.ok(isKnown(t, "a") && isKnown(t, "f") && !isKnown(t, "b") && !isKnown(undefined, "a"));
  assert.deepEqual(topOf(t, 5), ["a"]);
});

const strangers = Array.from({ length: 30 }, (_, i) => P(`s${i}`, `x${i}`, 0.2 + i * 0.6, { likes: i % 6 }));
test("lo nuevo de mis favoritos y de quien me gusta va en uno de cada dos lugares; el otro es para gente nueva", () => {
  const favs = Array.from({ length: 5 }, (_, i) => it(P(`f${i}`, `fav${i}`, 3 + i * 5))), liked = Array.from({ length: 4 }, (_, i) => P(`l${i}`, `gusta${i}`, 5 + i * 9));
  const taste = tasteOf(liked.flatMap(p => [1, 2, 3].map(h => ({ who: p.author.id, at: ago(h), w: 1 }))), favs.map(f => f.actor.id), "yo", T0);
  for (let s = 1; s < 80; s++) {
    const o = orderPage(favs, [...strangers, ...liked].map(sg), { me: "yo", pulse: none, now: T0, rnd: dice(s * 97), taste });
    const mine = o.slice(0, 12).map(k => !k.startsWith("s:s"));
    const n = mine.filter(Boolean).length;
    assert.ok(n >= 5 && n <= 6, o.slice(0, 12).join(" ")); // Un lugar puede ser de un post nuevo sin reacciones.
    assert.ok(mine[0] && mine[2] && !mine[1] && !mine[3]);
    assert.equal(new Set(o).size, 39); // No se pierde ninguno.
  }
});

test("quien publica diez veces no tapa a los demás", () => {
  const taste = tasteOf([1, 2, 3, 4].map(h => ({ who: "pesado", at: ago(h), w: 1 })), [], "yo", T0);
  const many = Array.from({ length: 10 }, (_, i) => P(`p${i}`, "pesado", 1 + i));
  for (let s = 1; s < 40; s++) {
    const o = orderPage([], [...many, ...strangers].map(sg), { me: "yo", pulse: none, now: T0, rnd: dice(s * 31), taste });
    assert.ok(o.slice(0, 12).filter(k => k.startsWith("s:p")).length <= 3);
  }
});

test("pesa quién lo escribe, lo que ya gustó y la charla; un «hola» sin foto baja y el título solo no suma", () => {
  const f = (p: WallPost, more = {}) => feel(entry(p), { me: "yo", pulse: none, now: T0, ...more });
  const base = f(P("a", "x", 5)), liked = tasteOf([1, 2, 3, 4].map(h => ({ who: "x", at: ago(h), w: 1 })), [], "yo", T0);
  assert.ok(f(P("a", "x", 5), { taste: liked }) > base + 0.5);
  assert.ok(f(P("a", "x", 5, { likes: 16 })) > f(P("a", "x", 5, { likes: 4 })) + 0.3 && f(P("a", "x", 5, { likes: 4 })) > base);
  assert.ok(f(P("a", "x", 5), { pulse: pulseOf([{ parent_id: "a", author_user_id: "z", created_at: ago(0.1) }, { parent_id: "a", author_user_id: "w", created_at: ago(0.1) }], "yo", T0) }) > base + 0.25);
  assert.ok(f(P("a", "x", 5, { body: "hola" })) < base - 0.4 && f(P("a", "x", 5, { body: "", attach: {} as never })) > base);
  assert.equal(f(P("a", "x", 5, { title: "un texto de largo normal" })), base);
  assert.ok(base > f(P("a", "x", 40)));
});

test("un post nuevo que nadie tocó tiene su lugar aunque haya muchos con likes, y más seguido para quien da likes", () => {
  const hot = Array.from({ length: 40 }, (_, i) => P(`h${i}`, `h${i}`, 13 + i / 2, { likes: 20 })), lone = Array.from({ length: 12 }, (_, i) => P(`n${i}`, `n${i}`, 7 + i / 4, { likes: 0 }));
  const news = (gives: number | undefined, s: number, me = "yo") => orderPage([], [...hot, ...lone].map(sg), { me, pulse: none, now: T0, rnd: dice(s * 41), gives }).slice(0, 12).filter(k => k.startsWith("s:n"));
  for (let s = 1; s < 40; s++) assert.deepEqual([0.3, undefined, 0.05, 0.01].map(g => news(g, s).length), [4, 2, 1, 1]);
  // A cada persona, otros: así salen todos.
  const by = new Map<string, number>();
  for (let s = 1; s <= 300; s++) for (const k of news(0.3, s, `persona${s}`)) by.set(k, (by.get(k) ?? 0) + 1);
  assert.equal(by.size, 12); assert.ok(Math.min(...by.values()) > 40 && Math.max(...by.values()) < 180, [...by.values()].join(" "));
});

test("cuánto reacciona cada uno: sin datos va en el medio, y quien nunca da like se lleva menos posts nuevos", () => {
  const t = tasteOf([1, 2, 3, 4, 5, 6].map(h => ({ who: "a", at: ago(h), w: 1, like: true })).concat([{ who: "a", at: ago(9 * 24), w: 1, like: true }]), [], "yo", T0);
  assert.equal(t.week, 6);
  assert.equal(givesOf(undefined, 0), 0.08);
  assert.ok(givesOf(t, 20) > 0.15 && givesOf(tasteOf([], [], "yo", T0), 200) < 0.04);
  assert.deepEqual([0.3, 0.08, 0.05, 0.01].map(g => [chanceEvery(g), firstViews(g)]), [[3, 12], [5, 12], [7, 8], [12, 5]]);
});

test("lo que abrí: lo de hace más de un mes y lo roto no cuentan", () => {
  assert.deepEqual(parseOpens(JSON.stringify([["p", "a", T0 - 1000], ["q", "b", T0 - 40 * 864e5], 3]), T0), [["p", "a", T0 - 1000]]);
  assert.deepEqual(parseOpens("{x", T0), []);
});

test("los gustos guardados en el navegador: vuelven igual y vencen en un día", () => {
  const t = tasteOf([{ who: "a", at: ago(1), w: 2 }], ["f"], "yo", T0), raw = packTaste(t, T0), back = unpackTaste(raw, T0 + 3.6e6)!;
  assert.ok(Math.abs(back.t.score.get("a")! - 2) < 0.02 && back.t.favs.has("f") && back.at === T0);
  assert.equal(unpackTaste(raw, T0 + 25 * 3.6e6), null);
  assert.equal(unpackTaste("{roto", T0), null); assert.equal(unpackTaste(null, T0), null);
});

test("las cards: por turnos, nadie dos veces, y una cada seis posts aunque cambie la página", () => {
  const c = (id: string): CardRow => ({ user_id: id, name: id, thumb: "u", updated_at: "" });
  assert.deepEqual(pickCards([["a", "b"].map(c), ["a", "f"].map(c), ["n", "m", "yo", "z"].map(c)], id => id === "yo", 5).map(r => r.user_id), ["a", "f", "n", "b", "m"]);
  assert.deepEqual(pickCards([[], [], []], () => false), []);
  const keys = (n: number, k: string) => Array.from({ length: n }, (_, i) => `${k}${i + 1}`);
  assert.deepEqual(cardPlaces(keys(22, "a"), 0), ["a4", "a10", "a16", "a22"]);
  assert.deepEqual(cardPlaces(keys(20, "b"), 22), ["b6", "b12", "b18"]); // 28, 34 y 40: sigue la cuenta.
});
