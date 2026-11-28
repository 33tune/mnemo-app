import test from "node:test";
import assert from "node:assert/strict";
import { stampOps, validStamp, resetStamps } from "./opStamp";

test("stamps of one batch are distinct and in order", () => {
  resetStamps();
  const s = stampOps(5, 1_000_000);
  assert.equal(new Set(s).size, 5);
  assert.deepEqual([...s].sort(), s);
});

test("a later batch never goes before an earlier one, even if the clock repeats or goes back", () => {
  resetStamps();
  const a = stampOps(3, 2_000_000);
  const b = stampOps(2, 2_000_000);
  const c = stampOps(2, 1_999_000);
  const all = [...a, ...b, ...c];
  assert.deepEqual([...all].sort(), all);
  assert.equal(new Set(all).size, all.length);
});

test("the server keeps only sane stamps", () => {
  const now = Date.parse("2026-11-28T12:00:00Z");
  assert.equal(validStamp("2026-11-28T12:00:01.000Z", now), "2026-11-28T12:00:01.000Z");
  assert.equal(validStamp("2026-11-20T12:00:00Z", now), null);
  assert.equal(validStamp("nope", now), null);
  assert.equal(validStamp(42, now), null);
});
