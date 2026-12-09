/**
 * MyLand OS (Etapa 4a) — Social unificado: nothing of Feed, Explorar or Salas got lost on the way into one window
 * (computer) / the Descubrir strip (phone).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const board = read("src/components/canvas/CanvasBoard.tsx");
const desk = read("src/components/os/DeskSocial.tsx");
const feed = read("src/components/feed/FeedPanel.tsx");
const explore = read("src/components/explore/ExplorePanel.tsx");
const rooms = read("src/components/rooms/RoomLists.tsx");
const phone = read("src/components/os/PhoneSocial.tsx");

test("compu: una sola ventana Social en lugar de los tres paneles sueltos", () => {
  assert.match(board, /<DeskSocial /);
  assert.doesNotMatch(board, /<ExplorePanel mode="dock" only="salas"/);
  assert.doesNotMatch(board, /\(railShown \|\| deskHome\) && !tourOn && feedOpen && \(/);
  assert.doesNotMatch(board, /\(railShown \|\| deskHome\) && !tourOn && exploreOpen && \(/);
  // The three views live inside it, kept mounted, plus the bell and the close button.
  assert.match(desk, /<FeedPanel mode="pane"/);
  assert.match(desk, /<ExplorePanel mode="pane" embedded hideSalas/);
  assert.match(desk, /<ExplorePanel mode="pane" embedded only="salas"/);
  assert.match(desk, /onNotices/);
  assert.match(desk, /Cerrar Social/);
  assert.match(desk, /seen\.feed && /);
});

test("compu: el Dock y los menús siguen llevando a cada vista", () => {
  for (const id of ["feed", "explorar", "salas", "favoritos"]) assert.match(board, new RegExp(`case "${id}": [^\\n]*toggleDeskPanel\\(`));
  assert.match(board, /case "social": [^\n]*closeDeskPanels\(\)[^\n]*toggleDeskPanel\(/);
  assert.match(board, /onView=\{v => \{ setSocialView\(v\); toggleDeskPanel\(v, true\); \}\}/);
  // Visitors on a computer keep their own Explorar / Feed panels (Etapa 4b-5 changes the other profile).
  assert.match(board, /!canEdit && exploreOpen && \(mobileFit \?/);
  assert.match(board, /!canEdit && feedOpen && \(mobileFit \?/);
});

test("Feed: escritor, actualizar, tirar para actualizar, fijados, salas, Descubrir y «posts nuevos»", () => {
  assert.match(feed, /<Composer /);
  assert.match(feed, /aria-label="Actualizar"/);
  assert.match(feed, /Tira para actualizar/);
  assert.match(feed, /Fijado/);
  assert.match(feed, /FeedRoomPost/);
  assert.match(feed, /<Discover layout="strip"/);
  assert.match(feed, /posts nuevos/);
  assert.match(desk, /<Discover layout="column"/);
  assert.match(phone, /<FeedPanel mode="screen" embedded discover /);
});

test("Explorar: buscador, favoritos (con editar), Cards / Stickers, orden y grilla", () => {
  assert.match(explore, /Buscar @usuario o nombre/);
  assert.match(explore, /Tus favoritos/);
  assert.match(explore, /"Fijado" : "Fijar"/);
  assert.match(explore, /"Oculto" : "Visible"/);
  assert.match(explore, /StickerWall/);
  assert.match(explore, /EXPLORE_TABS\.map/);
  assert.match(explore, /repeat\(auto-fill, minmax\(148px, 1fr\)\)/);
  // The grid leads: the favorites row is above the sort pills, the pills above the grid.
  const fav = explore.indexOf("Tus favoritos{"), pills = explore.indexOf('aria-label="Ordenar cards"'), grid = explore.indexOf("<ExploreThumb key");
  assert.ok(fav > 0 && fav < pills && pills < grid);
});

test("Salas: Abrir una sala, Personalizar y los filtros siempre a la vista", () => {
  assert.match(rooms, /Abrir una sala/);
  assert.match(rooms, /Personalizar mis salas/);
  assert.match(rooms, /\{rooms && \(\s*<div role="group" aria-label="Filtrar salas"/);
  assert.doesNotMatch(rooms, /rooms\.length > 2/);
});
