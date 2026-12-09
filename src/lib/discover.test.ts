import { test } from "node:test";
import assert from "node:assert/strict";
import { DISCOVER_TTL, discoverFresh, discoverUrl, patchDiscoverFavorite } from "./discover";

test("Descubrir: la caché vale 10 minutos y solo con cards", () => {
  const now = 1_000_000_000;
  assert.equal(discoverFresh({ at: now - 1000, seed: "s", items: [1] }, now), true);
  assert.equal(discoverFresh({ at: now - DISCOVER_TTL, seed: "s", items: [1] }, now), false);
  assert.equal(discoverFresh({ at: now - 1000, seed: "s", items: [] }, now), false);
  assert.equal(discoverFresh(null, now), false);
  // A clock that went back does not keep an old cache forever.
  assert.equal(discoverFresh({ at: now + 5000, seed: "s", items: [1] }, now), false);
});

test("Descubrir: pide Para ti desde el comienzo", () => {
  assert.equal(discoverUrl("a b", 12), "/api/explore?tab=para&offset=0&limit=12&seed=a%20b");
});

test("Descubrir: el corazón cambia solo esa card", () => {
  const list = [{ userId: "a", favorite: false }, { userId: "b", favorite: false }];
  assert.deepEqual(patchDiscoverFavorite(list, "b", true), [{ userId: "a", favorite: false }, { userId: "b", favorite: true }]);
});
