import { test } from "node:test";
import assert from "node:assert/strict";
import { ACC, DEFAULT_ORDER, LAYOUTS, cleanOrder, cleanOs, cleanOsLook, hslHex, orderFor, resolveOs, swapOrder, toHsl } from "./pocketOs";
import { appsFor, cleanPocket, layoutOf, pocketGate, pocketPremiumChange, stripPocketPremium } from "./pocket";
import { MAX_BOARDS, MAX_IMAGES, boardGrid, cleanMyBoard, coverOf } from "./myBoard";

test("a theme's look keeps known keys and safe values only", () => {
  assert.equal(cleanOsLook("mosaico", null), undefined);
  assert.deepEqual(cleanOsLook("grilla", { pal: 99, c: "red", dk: "yes", wp: -4, sh: 2.6, o: { linea: 9, numeros: 0, evil: 1 }, x: 1 }),
    { pal: ACC.length - 1, wp: 0, sh: 3, o: { linea: 2, numeros: 0 } });
  assert.deepEqual(cleanOsLook("aero", { c: "#AABBCC" }), { c: "#aabbcc" });
  assert.deepEqual(cleanOs({ mosaico: { dk: false }, dock: { dk: true }, kawaii: "x" }), { mosaico: { dk: false } });
});

test("the layout is shown only with the owner's Premium, and the choice stays saved", () => {
  const p = cleanPocket({ l: "kawaii", os: { kawaii: { dk: true } } });
  assert.equal(p.l, "kawaii");
  assert.equal(layoutOf(p, true), "kawaii");
  assert.equal(layoutOf(p, false), "dock");
  assert.equal(layoutOf(cleanPocket({ l: "dock" }), true), "dock", "dock is stored as nothing");
  assert.equal(cleanPocket({ l: "nope" }).l, undefined);
});

test("themes and their looks are Premium keys", () => {
  assert.ok(pocketPremiumChange({}, { l: "aero" }));
  assert.ok(pocketPremiumChange({ l: "aero" }, { l: "aero", os: { aero: { pal: 2 } } }));
  assert.ok(!pocketPremiumChange({ l: "aero" }, { l: "aero", wp: "negro" }));
  assert.ok(!pocketPremiumChange({ l: "aero" }, {}), "going back to Dock is always allowed");
  assert.equal(pocketGate({ pocket: {} }, { pocket: { l: "grilla" } }, { premium: false, tier: null }), "pocket");
  assert.equal(pocketGate({ pocket: {} }, { pocket: { l: "grilla" } }, { premium: true, tier: null }), null);
  assert.deepEqual(stripPocketPremium({ l: "grilla", os: { grilla: { dk: false } }, wp: "negro" }), { wp: "negro" });
});

test("a theme resolves from its defaults and one accent", () => {
  const r = resolveOs("grilla", undefined);
  assert.equal(r.dark, true);
  assert.equal(r.accHex, ACC[10][1]);
  assert.equal(r.own.linea, 1);
  const k = resolveOs("kawaii", { dk: true, c: "#3d5afe", o: { borde: 2 } });
  assert.equal(k.dark, true);
  assert.equal(k.ah, toHsl("#3d5afe")[0]);
  assert.equal(k.own.borde, 2);
  const i = resolveOs("aero", { sh: 2, fi: 2 }).icon("board", 40);
  assert.equal(i.r, "50%");
  assert.equal(i.bg, "transparent");
});

test("hslHex matches the hsl color", () => {
  assert.equal(hslHex(0, 100, 50), "#ff0000");
  assert.equal(hslHex(120, 100, 25), "#008000");
  assert.equal(hslHex(0, 0, 100), "#ffffff");
  const [h, s, l] = toHsl(hslHex(330, 45, 24));
  assert.ok(Math.abs(h - 330) <= 2 && Math.abs(s - 45) <= 2 && Math.abs(l - 24) <= 1);
});

test("Note it is an app only when its switch is on; a visit never gets a hidden one", () => {
  const base = { owner: false, hidden: [], ownerPlayer: false, playerOn: false, tracks: 0 };
  assert.ok(!appsFor(base).includes("notes"));
  assert.ok(appsFor({ ...base, notes: true }).includes("notes"));
  assert.ok(!appsFor({ ...base, notes: true, hidden: ["notes"] }).includes("notes"));
  assert.ok(appsFor({ ...base, owner: true, notes: true, hidden: ["notes"] }).includes("notes"));
  const v = appsFor({ ...base, notes: true });
  assert.ok(v.includes("board") && v.includes("apps") && !v.includes("settings"));
});

test("MyBoard data is cleaned strictly", () => {
  assert.deepEqual(cleanMyBoard(null), { v: 1, boards: [], subs: [] });
  const img = (k: number) => ({ id: `img${String(k).padStart(4, "0")}`, src: `https://x.supabase.co/storage/v1/object/public/m/a${k}.jpg`, at: k });
  const d = cleanMyBoard({
    boards: [
      { id: "abc123def", name: "  noche  ".repeat(9), col: 42, pat: -1, font: 9, lay: "weird", imgs: [img(1), { id: "x", src: "javascript:alert(1)", at: 1 }, img(2)], at: 5 },
      { id: "bad id!", name: "x", imgs: [] },
      ...Array.from({ length: 20 }, (_, k) => ({ id: `board${k}xx`, name: `b${k}`, imgs: [] })),
    ],
    subs: [{ u: "00000000-0000-4000-8000-000000000001", b: "abc123def" }, { u: "nope", b: "abc123def" }],
  });
  assert.equal(d.boards.length, MAX_BOARDS);
  const b = d.boards[0];
  assert.ok(b.name.length <= 40);
  assert.equal(b.lay, "grid");
  assert.deepEqual(b.imgs.map(m => m.id), ["img0001", "img0002"]);
  assert.ok(b.col >= 0 && b.col <= 7 && b.pat >= 0 && b.font >= 0 && b.font <= 2);
  assert.equal(d.subs.length, 1);
  const many = cleanMyBoard({ boards: [{ id: "abc123def", name: "a", imgs: Array.from({ length: 80 }, (_, k) => img(k)) }] });
  assert.equal(many.boards[0].imgs.length, MAX_IMAGES);
  assert.deepEqual(coverOf(b).map(m => m.id), ["img0002", "img0001"], "newest first");
});

test("the Inicio's order: free, clean, the Muro first by default, new widgets find their place", () => {
  for (const l of LAYOUTS) assert.equal(DEFAULT_ORDER[l][0], "wall", `${l} starts with the Muro`);
  assert.deepEqual(cleanOrder(["notes", "x", "wall", "notes", 3]), ["notes", "wall"]);
  assert.equal(cleanOrder("wall"), undefined);
  assert.deepEqual(cleanPocket({ ord: ["board", "wall", "evil"] }).ord, ["board", "wall"]);
  assert.equal(pocketPremiumChange(cleanPocket({}), cleanPocket({ ord: ["board", "wall"] })), false, "ordering is free");
  const all = ["wall", "friends", "mp3", "board", "notes"];
  assert.deepEqual(orderFor("fotoblog", undefined, all), ["wall", "board", "mp3", "notes", "friends"]);
  // Only what is shown; a saved order without a widget gets it where the theme puts it.
  assert.deepEqual(orderFor("grilla", ["board", "wall", "friends"], ["wall", "friends", "board"]), ["board", "wall", "friends"]);
  assert.deepEqual(orderFor("grilla", ["board", "wall", "friends"], all), ["board", "mp3", "wall", "friends", "notes"]);
  assert.deepEqual(orderFor("dock", ["notes"], ["wall", "notes"]), ["wall", "notes"], "a missing Muro goes back to its own place: first");
  assert.deepEqual(swapOrder(["wall", "board", "mp3"], "wall", "mp3"), ["mp3", "board", "wall"]);
  assert.deepEqual(swapOrder(["wall", "board"], "wall", "notes"), ["wall", "board"]);
});

test("MyBoard: 3 boards, 15 images, and every picture fits the open board", () => {
  assert.equal(MAX_BOARDS, 3);
  assert.equal(MAX_IMAGES, 15);
  assert.equal(boardGrid(4, false).cols, 2);
  assert.equal(boardGrid(15, false).cols, 3);
  const g = boardGrid(15, true);
  // 2 big (4 cells each) + 13 small = 21 cells = 7 full rows of 3
  const cells = Array.from({ length: 15 }, (_, i) => (g.big(i) ? 4 : 1)).reduce((a, b) => a + b, 0);
  assert.equal(cells % 3, 0);
  assert.equal(boardGrid(2, true).big(0), false);
});

test("Widgets en la sala: clean (free sizes, legacy tiles, no MP3), place inside the room, free spot", async () => {
  const { cleanRoomApps, placeApp, patchApp, removeApp, freeSpot, roomAppsValue, LIMITS } = await import("./roomApps");
  assert.equal(cleanRoomApps("x"), undefined);
  const c = cleanRoomApps([{ id: "wall", x: 10, y: 20, w: 9999, h: 10 }, { id: "wall", x: 0, y: 0 }, { id: "mp3", x: 1, y: 1 }, { id: "notes", x: 5, y: "a" },
    { id: "board", x: 1.6, y: 2, pin: true, size: "m", board: "abc123" }, { id: "notes", x: 3, y: 3, tone: "pink", back: "zz" }]);
  assert.deepEqual(c, [
    { id: "wall", x: 10, y: 20, w: LIMITS.wall.max[0], h: LIMITS.wall.min[1] },
    { id: "board", x: 2, y: 2, w: 312, h: 312, pin: true, board: "abc123" },
    { id: "notes", x: 3, y: 3, w: LIMITS.notes.def[0], h: LIMITS.notes.def[1], tone: "pink" },
  ]);
  const room = { x: 0, y: 0, w: 2560, h: 1440 };
  const p = placeApp(c, "friends", 5, 5, room);
  assert.deepEqual(p.find(a => a.id === "friends"), { id: "friends", x: 0, y: 0, w: LIMITS.friends.def[0], h: LIMITS.friends.def[1] });
  const far = placeApp(p, "wall", 99999, 99999, room);
  const w = far.find(a => a.id === "wall")!;
  assert.equal(w.x, 2560 - w.w);
  assert.equal(far.filter(a => a.id === "wall").length, 1);
  assert.equal(patchApp(far, "board", { pin: false }).find(a => a.id === "board")!.pin, undefined);
  assert.equal(patchApp(far, "board", { board: undefined }).find(a => a.id === "board")!.board, undefined);
  assert.equal(roomAppsValue(["wall", "board", "notes", "friends"].reduce((l, id) => removeApp(l, id as "wall"), far)), undefined);
  const card = { x: 1100, y: 440, w: 360, h: 560 };
  const s = freeSpot([], "board", card, room);
  assert.ok(s.x - LIMITS.board.def[0] / 2 >= card.x + card.w, "to the right of the card");
});

test("Widgets en la sala: resizing from a handle keeps the other side, the limits and the room", async () => {
  const { resizeBox } = await import("./roomApps");
  const room = { x: 0, y: 0, w: 2560, h: 1440 };
  const b = { x: 100, y: 100, w: 400, h: 300 };
  assert.deepEqual(resizeBox(b, "se", 50, 20, [200, 200], [800, 800], room), { x: 100, y: 100, w: 450, h: 320 });
  assert.deepEqual(resizeBox(b, "nw", 50, 20, [200, 200], [800, 800], room), { x: 150, y: 120, w: 350, h: 280 });
  assert.deepEqual(resizeBox(b, "w", 999, 0, [200, 200], [800, 800], room), { x: 300, y: 100, w: 200, h: 300 }, "never under the minimum");
  assert.deepEqual(resizeBox(b, "e", 9999, 0, [200, 200], [800, 800], room), { x: 100, y: 100, w: 800, h: 300 }, "never over the maximum");
  assert.equal(resizeBox({ x: 2300, y: 100, w: 200, h: 200 }, "e", 500, 0, [100, 100], [800, 800], room).w, 260, "stops at the room's wall");
  const r = resizeBox(b, "se", 200, 0, [100, 100], [2000, 2000], room, true);
  assert.equal(Math.round((r.w / r.h) * 100), Math.round((400 / 300) * 100), "Shift / the player keep the proportion");
  assert.deepEqual(resizeBox(b, "nw", 0, 0, [200, 200], [800, 800], room, true), b);
});

test("room widgets in Capas: default just above the card, own zIndex/layer once set, ids round-trip", async () => {
  const { cleanRoomApps, widgetLayers, widgetPaintZ, widgetOfLayerId, widgetLayerId } = await import("./roomApps");
  const apps = cleanRoomApps([{ id: "wall", x: 0, y: 0, w: 380, h: 540 }, { id: "board", x: 0, y: 0, w: 420, h: 480, zIndex: 40, layer: 2 }, { id: "notes", x: 0, y: 0, zIndex: "x", layer: 7 }])!;
  assert.equal(apps[1].zIndex, 40); assert.equal(apps[1].layer, 2);
  assert.equal(apps[2].zIndex, undefined); assert.equal(apps[2].layer, undefined);
  const wl = widgetLayers(apps, { zIndex: 5 }, { zIndex: 10, layer: 1 });
  assert.deepEqual(wl.map(w => [w.key, w.zIndex, w.layer]), [["wall", 11, 1], ["board", 40, 2], ["notes", 13, 1], ["player", 5, 1]]);
  assert.equal(widgetPaintZ(wl[0]), 111, "same paint as before: card z + layer × 100 + 1");
  assert.equal(widgetOfLayerId(widgetLayerId("player")), "player");
  assert.equal(widgetOfLayerId("rw:nope"), null);
  assert.equal(widgetOfLayerId("img-1"), null);
});

test("MyBoard pick: mine is used as is, someone else's is copied", async () => {
  const { usableAsIs } = await import("./boardPick");
  const base = "https://x.supabase.co/storage/v1/object/public/canvas-assets/";
  assert.equal(usableAsIs(`${base}me-1/a.webp`, "me-1"), true);
  assert.equal(usableAsIs(`${base}other/a.webp`, "me-1"), false);
  assert.equal(usableAsIs(`${base}a.webp`, "me-1"), false);
  assert.equal(usableAsIs("/editor/stickers/star.webp", "me-1"), true);
  assert.equal(usableAsIs("blob:http://x/1", "me-1"), false);
});
