import { test } from "node:test";
import assert from "node:assert/strict";
import { chatError, fmtClock, fmtLeft, minutesLeft } from "./chatRooms";

test("fmtLeft: minutes and hours", () => {
  assert.equal(fmtLeft(42), "42 min");
  assert.equal(fmtLeft(60), "1 h");
  assert.equal(fmtLeft(95), "1 h 35 min");
});
test("fmtClock: countdown", () => {
  assert.equal(fmtClock(41 * 60_000 + 58_000), "41:58");
  assert.equal(fmtClock(3 * 3600_000 + 5_000), "3:00:05");
  assert.equal(fmtClock(-5), "0:00");
});
test("minutesLeft rounds up and never goes negative", () => {
  const now = Date.parse("2026-12-01T21:00:00Z");
  assert.equal(minutesLeft("2026-12-01T21:00:30Z", now), 1);
  assert.equal(minutesLeft("2026-12-01T20:00:00Z", now), 0);
});
test("chatError maps server codes", () => {
  assert.match(chatError("chat_trials_used"), /Pro/);
  assert.match(chatError("chat_beta"), /prueba/);
  assert.match(chatError("whatever"), /No se pudo/);
});
