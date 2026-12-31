import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SLOT_MS, paceShift, paceSteps, slotOf } from "./roomPace";

test("una vuelta lenta va a 30 pasos por segundo; una muy corta no se toca", () => {
  assert.equal(paceSteps(5000), 150);
  assert.equal(paceSteps(400), null);
});

test("dos animaciones que arrancaron en otro momento terminan cambiando en el mismo turno", () => {
  for (const [start, ms] of [[1234.5, 5000], [77.7, 3200], [-900, 26000]]) {
    const n = paceSteps(ms)!, by = paceShift(start, ms, n, 20_000);
    assert.ok(Math.abs(by) <= SLOT_MS / 2 + 0.001);
    const edge = (start + by) / SLOT_MS;
    assert.ok(Math.abs(edge - Math.round(edge)) < 0.01, `${start}: ${edge}`);
  }
});

test("un turno dura lo mismo en una pantalla de 60 y en una de 120", () => {
  for (const hz of [60, 120]) {
    const seen = new Set(Array.from({ length: hz }, (_, i) => slotOf((i * 1000) / hz)));
    assert.equal(seen.size, 30);
  }
});

test("de visita en una compu, el Feed y Explorar abren Social, no el panel viejo", () => {
  const board = readFileSync("src/components/canvas/CanvasBoard.tsx", "utf8");
  assert.ok(!board.includes('<FeedPanel mode="dock"'));
  assert.ok(board.includes("view={visitSocial}"));
});
