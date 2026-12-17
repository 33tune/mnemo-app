import { test } from "node:test";
import assert from "node:assert/strict";
import { decideAuto, decideNudge, readMem, withDismiss, withNudge, EMPTY_MEM } from "./paywallMemory";

const H = 3_600_000;
const T0 = 1_800_000_000_000;

test("automático: sale sin cierres, espera 72 h tras el 1.º, 7 días tras el 2.º y se corta en el 3.º", () => {
  let m = readMem(null);
  assert.equal(decideAuto(m, T0), true);
  m = withDismiss(m, "ad", T0);
  assert.equal(decideAuto(m, T0 + 71 * H), false);
  assert.equal(decideAuto(m, T0 + 72 * H), true);
  m = withDismiss(m, "plans", T0 + 72 * H);
  assert.equal(decideAuto(m, T0 + 72 * H + 6 * 24 * H), false);
  assert.equal(decideAuto(m, T0 + 72 * H + 7 * 24 * H), true);
  m = withDismiss(m, "poster", T0 + 300 * H);
  assert.equal(decideAuto(m, T0 + 3000 * H), false);
});

test("automático: los cierres de paywalls contextuales no lo frenan", () => {
  const m = withDismiss(withDismiss(EMPTY_MEM, "stickers", T0), "music", T0);
  assert.equal(decideAuto(m, T0 + H), true);
});

test("recordatorio: entre 12 h y 14 días después de cerrar un contextual, 1 por motivo, 1 cada 72 h, 3 en total", () => {
  let m = withDismiss(EMPTY_MEM, "cardFx", T0);
  assert.equal(decideNudge(m, T0 + 11 * H), null);
  assert.equal(decideNudge(m, T0 + 12 * H), "cardFx");
  assert.equal(decideNudge(m, T0 + 15 * 24 * H), null);
  m = withNudge(m, "cardFx", T0 + 12 * H);
  assert.equal(decideNudge(m, T0 + 100 * H), null, "ese motivo ya se recordó");
  m = withDismiss(m, "music", T0 + 20 * H);
  assert.equal(decideNudge(m, T0 + 40 * H), null, "menos de 72 h desde el último recordatorio");
  assert.equal(decideNudge(m, T0 + 90 * H), "music");
});

test("recordatorio: el anuncio automático no se recuerda", () => {
  const m = withDismiss(EMPTY_MEM, "ad", T0);
  assert.equal(decideNudge(m, T0 + 24 * H), null);
});

test("readMem tolera basura", () => {
  assert.deepEqual(readMem("{no"), { d: [], nudges: [], nudged: {} });
  assert.deepEqual(readMem(JSON.stringify({ d: [{ r: 1 }], nudges: ["x"] })).d, []);
});
