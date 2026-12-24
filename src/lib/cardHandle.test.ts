import test from "node:test";
import assert from "node:assert/strict";
import { withAccountHandle } from "./cardHandle";

test("withAccountHandle: la card muestra el @ de la cuenta", () => {
  const cards = [{ id: "a", handle: "viejo", name: "Mi nombre" }];
  assert.deepEqual(withAccountHandle(cards, "@nuevo"), [{ id: "a", handle: "nuevo", name: "Mi nombre" }]);
  assert.equal(cards[0].handle, "viejo");
});

test("withAccountHandle: igual, vacío o sin cuenta = no toca nada", () => {
  const same = [{ handle: "nico" }], none = [{ handle: "" }], some = [{ handle: "x" }];
  assert.equal(withAccountHandle(same, "nico"), same);
  assert.equal(withAccountHandle(none, "nico"), none);
  assert.equal(withAccountHandle(some, ""), some);
});
