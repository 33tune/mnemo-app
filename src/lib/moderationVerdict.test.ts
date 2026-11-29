import { test } from "node:test";
import assert from "node:assert/strict";
import { verdictOf, removesFile } from "../../supabase/functions/moderate-images/verdict";
import { moderationCss } from "./moderationCss";

test("verdictOf: the user's rules", () => {
  assert.equal(verdictOf({}), "ok");
  assert.equal(verdictOf({ sexual: 0.1, "violence/graphic": 0.1 }), "ok");
  assert.equal(verdictOf({ sexual: 0.5 }), "doubt");
  assert.equal(verdictOf({ sexual: 0.9 }), "nude");
  assert.equal(verdictOf({ "violence/graphic": 0.6 }), "doubt");
  assert.equal(verdictOf({ "violence/graphic": 0.9 }), "gore");
  assert.equal(verdictOf({ "violence/graphic": 0.99 }), "extreme");
  assert.equal(verdictOf({ sexual: 0.85, violence: 0.7 }), "extreme");
  assert.equal(verdictOf({ sexual: Number.NaN }), "ok");
  assert.ok(removesFile("delete") && removesFile("delete_warn") && removesFile("ban"));
  assert.ok(!removesFile("blur") && !removesFile("none"));
});

test("moderationCss: blur and gone, only safe file names", () => {
  const css = moderationCss([
    { name: "u1/abcdefabcdef-1234-aaaa.webp", status: "blur" },
    { name: "u1/zzzzzzzzzzzzzzzzzzzz.png", status: "gone" },
    { name: 'u1/x"]{}body{display:none}', status: "gone" },
    { name: "u1/short.png", status: "gone" },
  ]);
  assert.match(css, /img\[src\*="abcdefabcdef-1234-aaaa\.webp"\]/);
  assert.match(css, /blur\(/);
  assert.match(css, /zzzzzzzzzzzzzzzzzzzz\.png/);
  assert.doesNotMatch(css, /display:none/);
  assert.doesNotMatch(css, /short\.png/);
  assert.equal(moderationCss([]), "");
});
