import test from "node:test";
import assert from "node:assert/strict";
import { shiftWidgets } from "./roomApps";

test("shiftWidgets: los widgets se mueven lo mismo que la sala", () => {
  const card = { roomApps: [{ id: "wall", x: 100, y: 50, w: 380, h: 540, pin: true, zIndex: 7 }, { id: "notes", x: -20, y: 900, w: 200, h: 200, tone: "pink" }],
    proPlayer: { on: true, x: 1500, y: 300, scale: 0.8 } };
  const out = shiftWidgets(card, -320, 40)!;
  assert.deepEqual(out.roomApps!.map(a => [a.x, a.y, a.w, a.h]), [[-220, 90, 380, 540], [-340, 940, 200, 200]]);
  assert.equal(out.roomApps![0].pin, true);
  assert.equal(out.roomApps![0].zIndex, 7);
  assert.equal(out.roomApps![1].tone, "pink");
  assert.deepEqual(out.proPlayer, { on: true, x: 1180, y: 340, scale: 0.8 });
  // Ida y vuelta (celular → compu) = el mismo lugar.
  const back = shiftWidgets(out, 320, -40)!;
  assert.deepEqual([back.roomApps![0].x, back.roomApps![0].y, back.proPlayer!.x], [100, 50, 1500]);
});

test("shiftWidgets: sin widgets, o el reproductor sin lugar propio, no escribe nada", () => {
  assert.equal(shiftWidgets({}, 10, 10), null);
  assert.equal(shiftWidgets({ roomApps: [], proPlayer: { x: undefined } }, 10, 10), null);
});
