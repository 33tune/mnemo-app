import { test } from "node:test";
import assert from "node:assert/strict";
import { CREATOR_NOTE_SKIP, creatorNoteAccepted, reachedEnd } from "./creatorNote";

test("creator note: accepted only with a saved date in the account's metadata", () => {
  assert.equal(creatorNoteAccepted(undefined), false);
  assert.equal(creatorNoteAccepted({}), false);
  assert.equal(creatorNoteAccepted({ handle: "nico" }), false);
  assert.equal(creatorNoteAccepted({ creator_note_v1: "" }), false);
  assert.equal(creatorNoteAccepted({ creator_note_v1: true }), false);
  assert.equal(creatorNoteAccepted({ handle: "nico", creator_note_v1: "2026-12-14T10:00:00.000Z" }), true);
});

test("creator note: the button waits for the real end of the scroll", () => {
  assert.equal(reachedEnd(0, 300, 900), false);
  assert.equal(reachedEnd(500, 300, 900), false);
  assert.equal(reachedEnd(599, 300, 900), true);   // 1 px of rounding
  assert.equal(reachedEnd(600, 300, 900), true);
  assert.equal(reachedEnd(0, 300, 300), true);     // everything fits: the end is already in view
});

test("creator note: never before the account exists (login, registro, elegir @)", () => {
  for (const p of ["/login", "/crear", "/setup", "/auth/callback", "/reset-password", "/terminos", "/admin", "/app", "/pro", "/regalo/abc"])
    assert.ok(CREATOR_NOTE_SKIP.test(p), p);
  for (const p of ["/dashboard", "/", "/nico", "/space"]) assert.ok(!CREATOR_NOTE_SKIP.test(p), p);
});
