import test from "node:test";
import assert from "node:assert/strict";
import { feedFirstArm, feedPillDue, plansWait } from "./feedFirst";

const FROM = "2026-12-23T00:00:00Z";
const NEW = "2026-12-24T10:00:00Z";
const id = (last: string) => `3f2c1b7a-0000-4000-8000-00000000000${last}`;

test("arm: fixed by the last digit of the account id", () => {
  for (const d of "02468ace") assert.equal(feedFirstArm(id(d), NEW, FROM), "feed", d);
  for (const d of "13579bdf") assert.equal(feedFirstArm(id(d), NEW, FROM), "control", d);
});

test("arm: older accounts, missing data and a switched-off test stay out", () => {
  assert.equal(feedFirstArm(id("0"), "2026-12-22T23:59:59Z", FROM), null);
  assert.equal(feedFirstArm(null, NEW, FROM), null);
  assert.equal(feedFirstArm(id("0"), null, FROM), null);
  assert.equal(feedFirstArm(id("0"), "nope", FROM), null);
  assert.equal(feedFirstArm(id("0"), NEW, null), null);
});

test("plans: control never waits; the feed group waits for the Feed, then shows them on the way out", () => {
  const o = { feedSeen: false, feedOnScreen: false, dueAtLoad: false };
  assert.equal(plansWait({ arm: "control", ...o }), false);
  assert.equal(plansWait({ arm: null, ...o }), false);
  assert.equal(plansWait({ arm: "feed", ...o }), true);
  assert.equal(plansWait({ arm: "feed", ...o, feedSeen: true, feedOnScreen: true }), true);
  assert.equal(plansWait({ arm: "feed", ...o, feedSeen: true }), false);
  assert.equal(plansWait({ arm: "feed", ...o, dueAtLoad: true }), false);
});

test("pill: photo, name and style are enough; links are not needed; gone after the Feed was seen", () => {
  const steps = (photo: boolean, links: boolean) => [{ id: "photo", done: photo }, { id: "name", done: true }, { id: "links", done: links }, { id: "style", done: true }];
  assert.equal(feedPillDue({ arm: "feed", feedSeen: false, steps: steps(true, false) }), true);
  assert.equal(feedPillDue({ arm: "feed", feedSeen: false, steps: steps(false, true) }), false);
  assert.equal(feedPillDue({ arm: "feed", feedSeen: true, steps: steps(true, false) }), false);
  assert.equal(feedPillDue({ arm: "control", feedSeen: false, steps: steps(true, true) }), false);
});
