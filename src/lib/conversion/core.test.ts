import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUY_ARMS, DAY, PEND_MAX, afterNotice, checkoutError, decideNotice, emptyConv, hashPct, livePending, pastDue,
  readConv, trialFrom, variantOf, type ConvMem, type SubLite,
} from "./core";

const T0 = Date.parse("2027-01-08T12:00:00Z");
const iso = (t: number) => new Date(t).toISOString();
const mem = (o: Partial<ConvMem> = {}): ConvMem => ({ ...emptyConv(), ...o });

test("variantes: estables por cuenta y repartidas", () => {
  assert.equal(hashPct("abc"), hashPct("abc"));
  assert.equal(variantOf("u1", "buy1", BUY_ARMS), variantOf("u1", "buy1", BUY_ARMS));
  let direct = 0;
  for (let i = 0; i < 2000; i++) if (variantOf(`user-${i}`, "buy1", BUY_ARMS) === "direct") direct++;
  assert.ok(direct > 850 && direct < 1150, `direct=${direct}`);
});

test("prueba de Creem: primer período (empieza con el Pro), no después del primer cobro", () => {
  const since = iso(T0 - 23 * DAY);
  const s: SubLite = { provider: "creem", status: "active", trial: true, period_start: since, period_end: iso(T0 + 7 * DAY) };
  assert.equal(trialFrom([s], since, T0)?.daysLeft, 7);
  assert.equal(trialFrom([{ ...s, period_start: iso(T0 - 2 * DAY), period_end: iso(T0 + 28 * DAY) }], iso(T0 - 32 * DAY), T0), null);
  assert.equal(trialFrom([{ ...s, trial: false }], since, T0), null);
  assert.equal(trialFrom([{ ...s, status: "canceled" }], since, T0), null);
  assert.equal(trialFrom([{ ...s, status: "scheduled_cancel" }], since, T0)?.canceled, true);
});

test("prueba de Paddle: trialing, con cancelación", () => {
  const s: SubLite = { provider: "paddle", status: "trialing", period_end: iso(T0 + 3 * DAY), cancel_at: null };
  assert.equal(trialFrom([s], null, T0)?.daysLeft, 3);
  assert.equal(trialFrom([{ ...s, cancel_at: iso(T0 + 3 * DAY) }], null, T0)?.canceled, true);
  assert.equal(trialFrom([{ ...s, status: "active" }], null, T0), null);
});

test("cobro fallido", () => {
  assert.equal(pastDue([{ provider: "creem", status: "unpaid", period_end: null }]), true);
  assert.equal(pastDue([{ provider: "paddle", status: "past_due", period_end: null }]), true);
  assert.equal(pastDue([{ provider: "creem", status: "active", period_end: null }]), false);
});

test("pendiente: vale 48 h y se va si ya compró lo que fue a buscar", () => {
  const pend = { at: T0 - 10 * 60_000, plan: "premium", from: "cardFx" };
  const free = { premium: false, pro: false };
  assert.deepEqual(livePending(mem({ pend }), free, T0), pend);
  assert.equal(livePending(mem({ pend }), { premium: true, pro: false }, T0), null);
  assert.equal(livePending(mem({ pend: { ...pend, at: T0 - PEND_MAX - 1 } }), free, T0), null);
  // Fue por Pro siendo Premium: sigue pendiente hasta que tenga Pro.
  assert.ok(livePending(mem({ pend: { ...pend, plan: "pro" } }), { premium: true, pro: false }, T0));
});

test("aviso del editor: cobro fallido primero (cada 3 días), retomar una vez por pendiente y no antes de 1 min", () => {
  const pend = { at: T0 - 10 * 60_000, plan: "premium", from: "ad" };
  const base = { now: T0, premium: false, pro: false, pastDue: false };
  assert.equal(decideNotice({ ...base, mem: mem({ pend }) })?.kind, "resume");
  assert.equal(decideNotice({ ...base, mem: mem({ pend: { ...pend, at: T0 - 30_000 } }) }), null);
  assert.equal(decideNotice({ ...base, mem: mem({ pend, pendShown: pend.at }) }), null);
  assert.equal(decideNotice({ ...base, pastDue: true, mem: mem({ pend }) })?.kind, "pastDue");
  assert.equal(decideNotice({ ...base, pastDue: true, mem: mem({ pend, dueAt: T0 - DAY }) })?.kind, "resume");
  let m = afterNotice(mem({ pend }), { kind: "resume", pend }, T0);
  assert.equal(decideNotice({ ...base, mem: m }), null);
  m = afterNotice(m, { kind: "pastDue" }, T0);
  assert.equal(m.dueAt, T0);
});

test("memoria: lectura tolerante", () => {
  const m = mem({ pend: { at: 5, plan: "pro", from: "music" }, pendShown: 5, dueAt: 9 });
  assert.deepEqual(readConv(JSON.stringify(m)), m);
  assert.deepEqual(readConv("{basura"), emptyConv());
  assert.deepEqual(readConv(JSON.stringify({ pend: { at: "x" }, dueAt: "y" })), emptyConv());
});

test("errores del checkout: cada código con un arreglo", () => {
  assert.equal(checkoutError("already_premium", "es").fix, "owned");
  assert.equal(checkoutError("login", "es").fix, "login");
  assert.equal(checkoutError("creem", "es").fix, "retry");
  assert.equal(checkoutError("lo-que-sea", "en").fix, "retry");
});
