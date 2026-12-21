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

test("Widgets en la sala: clean, place inside the room, one per app, free spot", async () => {
  const { cleanRoomApps, placeApp, patchApp, removeApp, freeSpot, tilePx, roomAppsValue } = await import("./roomApps");
  assert.equal(cleanRoomApps("x"), undefined);
  const c = cleanRoomApps([{ id: "wall", x: 10, y: 20, size: "w" }, { id: "wall", x: 0, y: 0 }, { id: "nope", x: 1, y: 1 }, { id: "notes", x: 5, y: "a" }, { id: "board", x: 1.6, y: 2, pin: true, size: "zz" }]);
  assert.deepEqual(c, [{ id: "wall", x: 10, y: 20, size: "w" }, { id: "board", x: 2, y: 2, size: "m", pin: true }]);
  const room = { x: 0, y: 0, w: 2560, h: 1440 };
  const p = placeApp(c, "notes", 5, 5, room);
  assert.deepEqual(p.find(a => a.id === "notes"), { id: "notes", x: 0, y: 0, size: "s" });
  const far = placeApp(p, "wall", 99999, 99999, room);
  const w = far.find(a => a.id === "wall")!;
  assert.equal(w.x, 2560 - tilePx("w").w);
  assert.equal(far.filter(a => a.id === "wall").length, 1);
  assert.equal(patchApp(far, "board", { pin: false }).find(a => a.id === "board")!.pin, undefined);
  assert.equal(roomAppsValue(removeApp(removeApp(removeApp(far, "wall"), "board"), "notes")), undefined);
  const card = { x: 1100, y: 440, w: 360, h: 560 };
  const s = freeSpot([], "board", card, room);
  assert.ok(s.x - tilePx("m").w / 2 >= card.x + card.w, "to the right of the card");
});
