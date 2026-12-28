import test from "node:test";
import assert from "node:assert/strict";
import { dimmed, feedLookOf, roomBgOf, roomPicture } from "./roomBack";

test("an untouched room shows nothing; what cannot be shown is left out", () => {
  assert.equal(roomBgOf(null), null);
  assert.equal(roomBgOf({ wallpaper: "", bgColor: "#0A0A0C" }), null);
  assert.equal(roomBgOf({ wallpaper: "javascript:alert(1)", bgColor: "red" }), null);
  assert.equal(roomBgOf({ wallpaper: "//otro.com/x.png" }), null);
  assert.deepEqual(roomBgOf({ wallpaper: "", bgColor: "#336699" }), { color: "#336699" });
  assert.deepEqual(roomBgOf({ wallpaper: "https://a.com/x.jpg", bgColor: "#0a0a0c" }), { image: "https://a.com/x.jpg" });
});
test("the sample wallpapers use their small copy", () => {
  assert.equal(roomPicture("https://a.com/editor/wallpapers/aurora.jpg"), "https://a.com/editor/wallpapers/aurora-thumb.webp");
  assert.equal(roomPicture("https://a.com/x.jpg"), "https://a.com/x.jpg");
});
test("a color goes as dark as a photo: white letters read over any of them", () => {
  assert.equal(dimmed("#ffffff"), "rgb(112, 112, 112)");
  assert.equal(dimmed("#000000"), "rgb(0, 0, 0)");
});
test("the Feed is black until somebody chooses", () => {
  assert.equal(feedLookOf(null), "black"); assert.equal(feedLookOf("1"), "black");
  assert.equal(feedLookOf("light"), "light"); assert.equal(feedLookOf("room"), "room");
});
