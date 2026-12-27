import { test } from "node:test";
import assert from "node:assert/strict";
import { ASK_EVERY, inOrder, liveTalks, orderPage, pulseOf, type Answer } from "./feedMix";
import { addSeen, mayShow, parseSeen } from "./feedSeen";
import type { FeedItem, SuggestedPost } from "./feed";
import type { PostAuthor, WallPost } from "./wall";

const T0 = Date.parse("2026-12-27T12:00:00Z"), ago = (min: number) => new Date(T0 - min * 6e4).toISOString();
const au = (id: string) => ({ id, handle: id }) as unknown as PostAuthor;
const P = (id: string, who: string, min: number, x: Partial<WallPost> = {}) => ({ id, author: au(who), wallOwner: who, parentId: null, createdAt: ago(min), likes: 0, replies: 0, reposts: 0, body: id, ...x }) as unknown as WallPost;
const sg = (p: WallPost, back?: boolean): SuggestedPost => ({ post: p, likedByFavs: 0, ...(back ? { back } : {}) });
const it = (p: WallPost): FeedItem => ({ kind: "post", at: p.createdAt, actor: p.author, post: p });
const say = (parent_id: string, author_user_id: string, min: number): Answer => ({ parent_id, author_user_id, created_at: ago(min) });
/** Repeatable chance. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

test("el pulso: gente nueva pesa más, se apaga con las horas y lo mío no cuenta", () => {
  const p = pulseOf([say("a", "x", 0), say("a", "y", 0), say("b", "x", 0), say("b", "x", 1), say("c", "x", 240), say("c", "y", 240), say("d", "yo", 1), say("e", "x", 400)], "yo", T0);
  assert.ok(p.get("a")!.heat > p.get("b")!.heat && p.get("b")!.heat > p.get("c")!.heat);
  assert.deepEqual(liveTalks(p), ["a", "c"]); // Hacen falta dos personas.
  assert.ok(!p.has("d") && !p.has("e"));
});

// Una página como las de verdad: posts nuevos, charlas, viejos y gente repetida.
const many = Array.from({ length: 36 }, (_, i) => P(`p${i}`, `u${i % 24}`, 30 + i * 45, { likes: i % 5 }));
const answers = [say("p20", "x", 5), say("p20", "y", 9), say("p20", "z", 14), say("p28", "x", 60), say("p28", "w", 70)];
const page = (seed: number, sugg = many.map(p => sg(p)), items: FeedItem[] = [], more = {}) => orderPage(items, sugg, { me: "yo", pulse: pulseOf(answers, "yo", T0), now: T0, rnd: dice(seed), ...more });

test("lo que se comenta ahora y lo nuevo van arriba, y cada recarga cambia el orden", () => {
  const all = Array.from({ length: 200 }, (_, i) => page(i * 7919 + 13).order), at = (id: string) => avg(all.map(o => o.indexOf(`s:${id}`)));
  assert.ok(at("p20") < 4, `charla viva: ${at("p20")}`); // Tiene 15 horas, pero hay tres personas escribiendo.
  assert.ok(at("p0") < 9 && at("p1") < 10, `nuevos: ${at("p0")} ${at("p1")}`);
  assert.ok(at("p34") > 18 && at("p21") > at("p20") + 8);
  assert.ok(new Set(all.map(o => o[0])).size >= 4); // No abre siempre el mismo.
  assert.equal(new Set(all[0]).size, 36); // No se pierde ni se repite ninguno.
});

test("quien le responde a otros sube un poco más", () => {
  const at = (givers: Set<string>) => avg(Array.from({ length: 300 }, (_, i) => page(i * 31 + 7, undefined, [], { givers }).order.indexOf("s:p6")));
  assert.ok(at(new Set(["u6"])) < at(new Set()) - 0.8);
});

test("nadie sale dos veces seguidas y las fotos van separadas", () => {
  const pic = (i: number): FeedItem => ({ kind: "repost_resource", at: ago(5 + i * 60), actor: au(`f${i}`), resource: { ownerId: "o", ownerHandle: "o", key: `im:${i}`, src: "x" } as never });
  for (let s = 1; s < 60; s++) {
    const { order } = page(s * 101, undefined, [0, 1, 2, 3].map(pic)), who = order.map(k => (k.startsWith("g:") ? k : `u${+k.slice(3) % 24}`));
    who.forEach((a, i) => assert.ok(!who.slice(Math.max(0, i - 3), i).includes(a), `${s}: ${a}`));
    const g = order.flatMap((k, i) => (k.startsWith("g:") ? [i] : []));
    g.forEach((n, i) => i && assert.ok(n - g[i - 1] > 3));
  }
});

test("lo que ya vi nunca abre la página, y mi post recién publicado sí", () => {
  const sugg = many.map((p, i) => sg(p, i === 20 || i === 28 || i === 2));
  for (let s = 1; s < 60; s++) for (const id of ["p20", "p28", "p2"]) assert.ok(page(s * 77, sugg).order.indexOf(`s:${id}`) >= 5);
  const mine = it(P("mio", "yo", 1)), boost = it(P("of", "nico", 300)), pro = it(P("pro", "zz", 200));
  const { order } = page(5, undefined, [boost, mine, pro], { top: new Set(["of"]), third: new Set(["pro"]) });
  const ids = order.map(k => k.split(":")[k.startsWith("s:") ? 1 : 2]);
  assert.deepEqual([ids.slice(0, 2).sort(), ids[4]], [["mio", "of"], "pro"]);
});

test("un corazón después no mueve nada", () => {
  const { order } = page(9), sugg = many.map(p => sg({ ...p, likes: 99 }));
  assert.deepEqual(inOrder([], sugg, order).map(e => e.key), order);
  assert.deepEqual(inOrder([], sugg.slice(1), order).map(e => e.key), order.filter(k => k !== "s:p0"));
});

test("los carteles: quién comenta ahora, y pocos «Sé la primera respuesta»", () => {
  const { order, why } = page(3);
  assert.deepEqual(why.p20, { live: 3 }); assert.equal(why.p28?.live, undefined); // Hace una hora ya no es «ahora».
  const asks = order.flatMap((k, i) => (why[k.slice(2)]?.ask ? [i] : []));
  assert.ok(asks.length > 0 && asks.length <= 5); asks.forEach((n, i) => i && assert.ok(n - asks[i - 1] >= ASK_EVERY));
});

test("un post visto vuelve solo si siguió la charla, y cada vez cuesta más", () => {
  const talk = (...min: number[]) => pulseOf(min.map((m, i) => say("a", `v${i}`, m)), "yo", T0).get("a");
  const saw = (min: number, n = 1) => { let s = parseSeen(null); for (let i = 0; i < n; i++) s = addSeen(s, ["a"], T0 - min * 6e4); return s; };
  assert.ok(mayShow(parseSeen(null), "a", undefined, T0));
  assert.ok(!mayShow(saw(60), "a", undefined, T0)); // Nadie escribió.
  assert.ok(!mayShow(saw(60), "a", talk(70, 80, 90), T0)); // Escribieron antes de que lo viera.
  assert.ok(mayShow(saw(60), "a", talk(5, 80), T0));
  assert.ok(!mayShow(saw(3), "a", talk(1), T0)); // Recién visto: descansa.
  assert.ok(!mayShow(saw(60, 3), "a", talk(5, 6), T0) && mayShow(saw(60, 3), "a", talk(5, 6, 7), T0)); // Visto tres veces: hacen falta tres.
  assert.ok(mayShow(saw(150), "a", talk(160, 165, 170), T0) && !mayShow(saw(150, 3), "a", talk(160, 165, 170), T0)); // Horas después, si la charla sigue viva.
});

test("lo visto se guarda y se lee, también lo de la versión anterior", () => {
  const s = addSeen(addSeen(parseSeen(null), ["a", "b"], 5), ["a"], 9);
  assert.deepEqual([...s], [["b", { at: 5, n: 1 }], ["a", { at: 9, n: 2 }]]);
  assert.deepEqual([...parseSeen(JSON.stringify([...s].map(([id, x]) => [id, x.at, x.n])))], [...s]);
  assert.deepEqual([...parseSeen('[["v",9],["roto"]]', 7)], [["v", { at: 7, n: 1 }]]);
  assert.equal(parseSeen('{"x":1}').size, 0);
  assert.equal(addSeen(s, Array.from({ length: 2000 }, (_, i) => `n${i}`)).size, 1500);
});
