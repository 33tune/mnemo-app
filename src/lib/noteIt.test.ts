import { test } from "node:test";
import assert from "node:assert/strict";
import { packStroke, strokePath, strokesSize, NOTE_PX } from "./noteIt";

test("packStroke: integer points inside the paper, close points dropped, last point kept", () => {
  const s = packStroke({ c: "#000", w: 6, p: [-10, 5.4, 1, 6, 2, 7, 300.6, 700, 301, 701] });
  assert.deepEqual(s.p, [0, 5, 301, NOTE_PX, 301, NOTE_PX]);
});

test("strokePath: a dot, a line and a curve", () => {
  assert.equal(strokePath([]), "");
  assert.equal(strokePath([10, 10]), "M10 10l0.01 0");
  assert.match(strokePath([0, 0, 10, 10, 20, 0, 30, 10]), /^M0 0Q10 10 15 5Q20 0 25 5L30 10$/);
});

test("strokesSize stays well under the 24 KB the database allows for a normal drawing", () => {
  const long = { c: "#ff2d55", w: 6, p: Array.from({ length: 400 }, (_, k) => k % 600) };
  assert.ok(strokesSize([long, long]) < 24000);
});

import { trialDaysLeft } from "./noteIt";
test("trialDaysLeft: whole days left, null when over or Pro", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  assert.equal(trialDaysLeft("2026-12-12T12:00:00Z", now), 3);
  assert.equal(trialDaysLeft("2026-12-09T13:00:00Z", now), 1);
  assert.equal(trialDaysLeft("2026-12-09T11:00:00Z", now), null);
  assert.equal(trialDaysLeft(null, now), null);
});
