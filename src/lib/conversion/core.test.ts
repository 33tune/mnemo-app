import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUY_ARMS, DAY, EMPTY_CONV, afterShown, achieveCheckDue, decideMoment, hashPct, readConv, renewalStage, retDue,
  stepsOf, stepsDone, trialDue, trialFrom, variantOf, type ConvMem, type SubLite, type TrialInfo,
} from "./core";

const T0 = Date.parse("2027-01-08T12:00:00Z");
const iso = (t: number) => new Date(t).toISOString();
const mem = (o: Partial<ConvMem> = {}): ConvMem => ({ ...EMPTY_CONV, ren: {}, trial: [], ...o });

test("variantes: estables por cuenta y repartidas", () => {
  assert.equal(hashPct("abc"), hashPct("abc"));
  assert.equal(variantOf("u1", "e1", BUY_ARMS), variantOf("u1", "e1", BUY_ARMS));
  let direct = 0;
  for (let i = 0; i < 2000; i++) if (variantOf(`user-${i}`, "buy1", BUY_ARMS) === "direct") direct++;
  assert.ok(direct > 850 && direct < 1150, `direct=${direct}`);
});

test("prueba de Creem: primer período (empieza con el Pro), no después del primer cobro", () => {
  const since = iso(T0 - 23 * DAY);
  const trialSub: SubLite = { provider: "creem", status: "active", trial: true, period_start: since, period_end: iso(T0 + 7 * DAY) };
  const t = trialFrom([trialSub], since, T0);
  assert.ok(t);
  assert.equal(t.daysLeft, 7);
  assert.equal(t.canceled, false);
  // Después del primer cobro: el período nuevo empieza 30 días después del Pro.
  const paid: SubLite = { ...trialSub, period_start: iso(T0 - 2 * DAY), period_end: iso(T0 + 28 * DAY) };
  assert.equal(trialFrom([paid], iso(T0 - 32 * DAY), T0), null);
  // Nació sin prueba (Pro solo): nunca es prueba.
  assert.equal(trialFrom([{ ...trialSub, trial: false }], since, T0), null);
  // Cancelada del todo: ya no da Pro.
  assert.equal(trialFrom([{ ...trialSub, status: "canceled" }], since, T0), null);
  // Cancelada a fin de período: sigue, marcada.
  assert.equal(trialFrom([{ ...trialSub, status: "scheduled_cancel" }], since, T0)?.canceled, true);
});

test("prueba de Paddle: trialing, con cancelación", () => {
  const s: SubLite = { provider: "paddle", status: "trialing", period_end: iso(T0 + 3 * DAY), cancel_at: null };
  assert.equal(trialFrom([s], null, T0)?.daysLeft, 3);
  assert.equal(trialFrom([{ ...s, cancel_at: iso(T0 + 3 * DAY) }], null, T0)?.canceled, true);
  assert.equal(trialFrom([{ ...s, status: "active" }], null, T0), null);
  assert.equal(trialFrom([{ ...s, period_end: iso(T0 - DAY) }], null, T0), null);
});

const tr = (daysLeft: number, canceled = false): TrialInfo => ({ provider: "creem", endsAt: T0 + daysLeft * DAY, daysLeft, canceled });

test("aviso de renovación: a 7 y a 3 días, una vez cada uno, nunca si canceló", () => {
  assert.equal(renewalStage(tr(10), []), null);
  assert.equal(renewalStage(tr(7), []), "d7");
  assert.equal(renewalStage(tr(5), ["d7"]), null);
  assert.equal(renewalStage(tr(3), ["d7"]), "d3");
  assert.equal(renewalStage(tr(2), []), "d3");
  assert.equal(renewalStage(tr(1), ["d3"]), null);
  assert.equal(renewalStage(tr(3, true), []), null);
});

test("pasos de Tu mes Pro", () => {
  const none = stepsOf({ presets: 0 });
  assert.equal(stepsDone(none), 1);
  const all = stepsOf({ player: { on: true }, prefs: { roomPets: ["fox"], look: { box: "y2k" } }, presets: 1 });
  assert.equal(stepsDone(all), 5);
  assert.equal(stepsOf({ prefs: { roomPets: ["fox"], petsOff: true }, presets: 0 }).pet, false);
  assert.equal(stepsOf({ prefs: { look: { box: "y2k" }, plain: true }, presets: 0 }).box, false);
});

test("Tu mes Pro: hasta 3 veces, 48 h entre cada una, no faltando 7 días o menos, no si está todo hecho", () => {
  const steps = stepsOf({ presets: 0 });
  assert.equal(trialDue(tr(20), steps, [], T0), true);
  assert.equal(trialDue(tr(20), steps, [T0 - 47 * 3_600_000], T0), false);
  assert.equal(trialDue(tr(20), steps, [T0 - 48 * 3_600_000], T0), true);
  assert.equal(trialDue(tr(20), steps, [1, 2, 3], T0), false);
  assert.equal(trialDue(tr(7), steps, [], T0), false);
  const all = stepsOf({ player: { on: true }, prefs: { roomPets: ["fox"], look: { box: "a" } }, presets: 2 });
  assert.equal(trialDue(tr(20), all, [], T0), false);
});

test("vuelta de un checkout sin pagar: entre 1 min y 48 h, no si ya lo tiene", () => {
  const pend = { at: T0 - 10 * 60_000, plan: "premium", from: "cardFx" };
  assert.equal(retDue(pend, false, T0), true);
  assert.equal(retDue(pend, true, T0), false);
  assert.equal(retDue({ ...pend, at: T0 - 30_000 }, false, T0), false);
  assert.equal(retDue({ ...pend, at: T0 - 49 * 3_600_000 }, false, T0), false);
  assert.equal(retDue(null, false, T0), false);
});

test("prioridad: renovación > vuelta de checkout > Tu mes Pro > logro", () => {
  const base = { now: T0, premium: false, pro: false, steps: null, trial: null, gotLove: true };
  const pend = { at: T0 - 10 * 60_000, plan: "premium", from: "ad" };
  assert.equal(decideMoment({ ...base, mem: mem() })?.kind, "achieve");
  assert.equal(decideMoment({ ...base, mem: mem({ pend }) })?.kind, "ret");
  const t = tr(6);
  assert.equal(decideMoment({ ...base, premium: true, pro: true, trial: t, steps: stepsOf({ presets: 0 }), mem: mem({ pend }) })?.kind, "renewal");
  // Compró (Premium) después de abrir el checkout: no se pregunta.
  assert.equal(decideMoment({ ...base, premium: true, gotLove: false, mem: mem({ pend }) }), null);
  // Abrió el checkout de Pro siendo Premium y no lo compró: sí se pregunta.
  assert.equal(decideMoment({ ...base, premium: true, gotLove: false, mem: mem({ pend: { ...pend, plan: "pro" } }) })?.kind, "ret");
  const t20 = tr(20);
  assert.equal(decideMoment({ ...base, premium: true, pro: true, trial: t20, steps: stepsOf({ presets: 0 }), mem: mem() })?.kind, "trial");
  // Logro: solo sin Premium y una vez.
  assert.equal(decideMoment({ ...base, premium: true, mem: mem() }), null);
  assert.equal(decideMoment({ ...base, mem: mem({ ach: true }) }), null);
});

test("memoria: después de mostrar y lectura tolerante", () => {
  const t = tr(3);
  let m = afterShown(mem(), { kind: "renewal", stage: "d3", trial: t }, T0);
  assert.deepEqual(m.ren[String(t.endsAt)].sort(), ["d3", "d7"]);
  m = afterShown({ ...m, pend: { at: 1, plan: "premium", from: "x" } }, { kind: "ret", plan: "premium", from: "x" }, T0);
  assert.equal(m.pend, null);
  m = afterShown(m, { kind: "trial", trial: tr(20) }, T0);
  assert.deepEqual(m.trial, [T0]);
  m = afterShown(m, { kind: "achieve" }, T0);
  assert.equal(m.ach, true);
  assert.deepEqual(readConv(JSON.stringify(m)), m);
  assert.deepEqual(readConv("{basura"), mem());
  assert.deepEqual(readConv(JSON.stringify({ pend: { at: "x" }, trial: ["a", 3] })), mem({ trial: [3] }));
});

test("logro: consultar como mucho una vez por día y solo sin Premium", () => {
  assert.equal(achieveCheckDue(mem(), false, false, T0), true);
  assert.equal(achieveCheckDue(mem({ achAt: T0 - 3_600_000 }), false, false, T0), false);
  assert.equal(achieveCheckDue(mem(), true, false, T0), false);
  assert.equal(achieveCheckDue(mem({ ach: true }), false, false, T0), false);
});
