/**
 * Pocket OS (2026-12-14): Avisos moved to Social, and the editor's «Muro» menu moved to the phone's Personalizar.
 * Nothing got lost on the way: every control of the old menu is in Personalizar with the same write, the notices keep
 * their data, links and «Agregar», and the old entry points (bell, Dock, menus, ⌥2, ?tab=news) lead to Social.
 */
import { appsFor, type PocketApp } from "@/lib/pocket";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { noticeMatches } from "@/components/os/SocialNotices";

const read = (p: string) => readFileSync(p, "utf8");
const board = read("src/components/canvas/CanvasBoard.tsx");
const phone = read("src/components/os/PhoneSocial.tsx");
const desk = read("src/components/os/DeskSocial.tsx");
const notices = read("src/components/os/SocialNotices.tsx");
const os = read("src/components/pocket/PocketOS.tsx");
const wall = read("src/components/wall/WallPanel.tsx");
const settings = read("src/components/pocket/PocketSettings.tsx");
const wallMenu = read("src/components/canvas/ProfileWallMenu.tsx");
const studio = read("src/components/os/studio/studioLogic.ts");

test("Avisos: filtros (Todo / Muro y respuestas / Likes / Favoritos)", () => {
  const kinds = ["wall", "reply", "mention", "like", "favorite", "repost", "rcomment", "rlike"] as const;
  assert.deepEqual(kinds.filter(k => noticeMatches(k, "todo")), [...kinds]);
  assert.deepEqual(kinds.filter(k => noticeMatches(k, "muro")), ["wall", "reply", "mention", "rcomment"]);
  assert.deepEqual(kinds.filter(k => noticeMatches(k, "likes")), ["like", "repost", "rlike"]);
  assert.deepEqual(kinds.filter(k => noticeMatches(k, "favs")), ["favorite"]);
});

test("Avisos viven en Social (celular y compu), con los mismos datos y acciones", () => {
  assert.match(phone, /<SocialNotices /);
  assert.match(desk, /<SocialNotices /);
  assert.match(phone, /aria-pressed=\{notices\}/);
  assert.match(desk, /aria-pressed=\{notices\}/);
  // Same query (marks them seen), same «Agregar» back, same links, «Marcar como vistos».
  assert.match(notices, /useActivity\(!demo\)/);
  assert.match(notices, /from\("favorites"\)\.insert/);
  assert.match(notices, /\?muro=recursos/);
  assert.match(notices, /Marcar como vistos/);
  assert.match(notices, /markActivitySeen\(\)/);
});

test("Avisos ya no están en el dorso; los accesos viejos llevan a Social", () => {
  assert.doesNotMatch(os, /notices/);
  assert.doesNotMatch(wall, /NewsTab|useActivity/);
  assert.match(board, /noticesRef\.current = openNotices/);
  assert.match(board, /tabQ === "news" && canEdit\) noticesRef\.current\?\.\(\)/);
  assert.match(board, /goPhoneTab\("social"\)/);
  for (const k of ["onBell={openNotices}", 'case "avisos": openNotices()', '{ label: "Avisos", keys: mk("⌥2", "Alt+2"), run: openNotices }'])
    assert.ok(board.includes(k), k);
});

test("Muro del editor → Personalizar: cada control viejo tiene su lugar, con la misma escritura", () => {
  // Privacidad («Mostrar mis Fragmentos» solo sale si estaba apagado)
  assert.match(settings, /setBox\(\{ hidden: v \? undefined : true \}\)/);
  assert.match(settings, /wall\.setOff\(v === "me"\)/);
  assert.match(settings, /res\.hidden && <Switch .*res\.set\(\{ hidden: false \}\)/);
  assert.match(settings, /res\.set\(\{ locked: !v \}\)/);
  // Fondo: como la card / propio (el mismo menú de fondo) + esquinas
  assert.match(settings, /<ProfileBackgroundMenu effective=\{ownFx\} raw=\{ownFx\} onChange=\{setOwnBg\} \/>/);
  assert.match(settings, /COMMENTS_RADIUS\.max/);
  // Efectos: como la card / ninguno / propios (la misma galería)
  assert.match(settings, /\["own", "Propios"\]/);
  assert.match(settings, /<CardEffectsSection effective=\{wallFx\} raw=\{wallFx\} onChange=\{setOwnFx\} \/>/);
  // Textos: todas las fuentes, color libre, acento libre
  assert.match(settings, /<FontField [^>]*fonts=\{CANVAS_FONTS\}/);
  assert.match(settings, /onCustom=\{color => onSaveFree\(\{ commentsBox: setBox\(\{ color \}\) \}\)\}/);
  assert.match(settings, /onCustom=\{accent => onSaveFree\(\{ commentsBox: setBox\(\{ accent \}\) \}\)\}/);
});

test("el menú Muro del editor ya no existe (solo queda el Botón, que está en el frente)", () => {
  for (const gone of ["WallMainSection", "WallBgSection", "WallFxSection", "WallTextSection"]) assert.doesNotMatch(wallMenu, new RegExp(gone));
  assert.match(wallMenu, /export function WallButtonSection/);
  assert.doesNotMatch(read("src/lib/inspectorObjects.ts"), /"wallMain"|"wallBg"|"wallFx"|"wallText"/);
  assert.match(studio, /id: "pocket", label: "Personalizar"/);
  assert.match(studio, /id: "wallButton", label: "Botón del muro", object: "wallButton"/);
  assert.match(board, /if \(next === "muro"\) openPocketSettings\(\)/);
  assert.ok(existsSync("src/components/pocket/PocketSettings.tsx"));
});

test("Quitar un widget lo esconde de las visitas; el Muro nunca; ponerlo lo muestra", () => {
  const os = read("src/components/pocket/PocketOS.tsx");
  assert.match(os, /hide: id === "wall" \? undefined : \[\.\.\.new Set\(\[\.\.\.\(prefs\.hide \?\? \[\]\), id\]\)\]/);
  assert.match(os, /hide: \(prefs\.hide \?\? \[\]\)\.filter\(x => x !== id\)/);
  const visit = (hidden: PocketApp[]) => appsFor({ owner: false, hidden, ownerPlayer: true, playerOn: true, tracks: 1, notes: true, shelf: 1 });
  assert.ok(visit([]).includes("mp3"));
  assert.ok(!visit(["mp3"]).includes("mp3"));
  assert.ok(visit(["mp3"]).includes("wall"));
});
