import test from "node:test";
import assert from "node:assert/strict";
import { makeRenew, saveWait } from "./saveRetry";

test("guardar que falla: cada intento espera más, hasta un minuto; en una hora son pocos", () => {
  assert.equal(saveWait(0), 0);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 500].map(n => saveWait(n, 0.5)), [2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  let t = 0, n = 0;
  while (t < 3.6e6) t += saveWait(++n, 0);
  assert.ok(n < 90, `${n}`);
});

test("la sesión se renueva solo si la base la rechazó, y una vez por minuto", async () => {
  let t = 0, n = 0;
  const renew = makeRenew(() => t), go = async () => { n++; };
  assert.equal(await renew(500, go), false);
  assert.equal(await renew(401, go), true);
  t = 30_000; assert.equal(await renew(401, go), false);
  t = 61_000; assert.equal(await renew(401, () => Promise.reject(new Error("x"))), false);
  assert.equal(n, 1);
});
