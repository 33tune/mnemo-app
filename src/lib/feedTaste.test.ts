/** Quién le interesa a cada uno, cómo ordena el Feed con eso, y las cards entre los posts (2026-12-28). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { orderPage, pulseOf, worth } from "./feedMix";
import { isKnown, tasteOf, topOf } from "./feedTaste";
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
test("lo nuevo de mis favoritos y de quien me gusta va primero: tres de cada cuatro; el otro lugar es para gente nueva", () => {
  const favs = Array.from({ length: 5 }, (_, i) => it(P(`f${i}`, `fav${i}`, 3 + i * 5))), liked = Array.from({ length: 4 }, (_, i) => P(`l${i}`, `gusta${i}`, 5 + i * 9));
  const taste = tasteOf(liked.flatMap(p => [1, 2, 3].map(h => ({ who: p.author.id, at: ago(h), w: 1 }))), favs.map(f => f.actor.id), "yo", T0);
  for (let s = 1; s < 80; s++) {
    const o = orderPage(favs, [...strangers, ...liked].map(sg), { me: "yo", pulse: none, now: T0, rnd: dice(s * 97), taste });
    const mine = o.slice(0, 12).map(k => !k.startsWith("s:s"));
    assert.equal(mine.filter(Boolean).length, 9, o.slice(0, 12).join(" "));
    [3, 7, 11].forEach(i => assert.ok(!mine[i]));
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

test("a un post que a nadie le interesó se le termina la prueba, y uno de dos palabras vale menos", () => {
  const w = (p: WallPost, taste?: ReturnType<typeof tasteOf>) => worth(entry(p), { me: "yo", pulse: none, now: T0, taste });
  const dead = { likes: 0 };
  assert.ok(w(P("a", "x", 5, dead)) < w(P("b", "x", 5)) * 0.65);
  assert.ok(w(P("a", "x", 12, dead)) < w(P("b", "x", 12)) * 0.45);
  assert.equal(w(P("a", "x", 1, { ...dead, body: "hola" })) / w(P("b", "x", 1, dead)), 0.6);
  assert.equal(w(P("a", "x", 1, { ...dead, body: "", attach: {} as never })), w(P("b", "x", 1, dead)));
  // De alguien que sigo, no se castiga.
  const t = tasteOf([], ["x"], "yo", T0);
  assert.ok(w(P("a", "x", 12, { ...dead, body: "hola" }), t) > w(P("a", "x", 12, { ...dead, body: "hola" })) * 3);
});

test("las cards: por turnos, nadie dos veces, y una cada ocho posts aunque cambie la página", () => {
  const c = (id: string): CardRow => ({ user_id: id, name: id, thumb: "u", updated_at: "" });
  assert.deepEqual(pickCards([["a", "b"].map(c), ["a", "f"].map(c), ["n", "m", "yo", "z"].map(c)], id => id === "yo", 5).map(r => r.user_id), ["a", "f", "n", "b", "m"]);
  assert.deepEqual(pickCards([[], [], []], () => false), []);
  const keys = (n: number, k: string) => Array.from({ length: n }, (_, i) => `${k}${i + 1}`);
  assert.deepEqual(cardPlaces(keys(22, "a"), 0), ["a4", "a12", "a20"]);
  assert.deepEqual(cardPlaces(keys(20, "b"), 22), ["b6", "b14"]); // 28 y 36: sigue la cuenta.
});
