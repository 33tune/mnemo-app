/**
 * MyLand OS (Etapa 4a) — Social unificado: nothing of Feed or Explorar got lost on the way into one window
 * (computer) / one screen (phone). Descubrir left the Feed on 2026-12-26.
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
const phone = read("src/components/os/PhoneSocial.tsx");

test("compu: una sola ventana Social en lugar de los tres paneles sueltos", () => {
  assert.match(board, /<DeskSocial /);
  assert.doesNotMatch(board, /<ExplorePanel mode="dock" only="salas"/);
  assert.doesNotMatch(board, /\(railShown \|\| deskHome\) && !tourOn && feedOpen && \(/);
  assert.doesNotMatch(board, /\(railShown \|\| deskHome\) && !tourOn && exploreOpen && \(/);
  // The views live inside it, kept mounted, plus the bell and the close button.
  assert.match(desk, /<FeedPanel mode="pane"/);
  assert.match(desk, /<ExplorePanel mode="pane" embedded startTab/);
  // Salas de chat borradas (2026-12-15).
  assert.doesNotMatch(desk + board + phone + feed + explore, /only="salas"|ChatRoomHost|FeedRoomPost|SalasTab/);
  assert.match(desk, /onNotices/);
  assert.match(desk, /Cerrar Social/);
  assert.match(desk, /seen\.feed && /);
});

test("compu: el Dock y los menús siguen llevando a cada vista", () => {
  for (const id of ["feed", "explorar", "favoritos"]) assert.match(board, new RegExp(`case "${id}": [^\\n]*toggleDeskPanel\\(`));
  assert.match(board, /case "social": [^\n]*closeDeskPanels\(\)[^\n]*toggleDeskPanel\(/);
  assert.match(board, /onView=\{v => \{ setNoticesOn\(false\); setSocialView\(v\); toggleDeskPanel\(v, true\); \}\}/);
  // On somebody's profile: the phone keeps its screens; a computer opens this same Social (2026-12-31).
  assert.match(board, /!canEdit && exploreOpen && \(mobileFit\s/);
  assert.match(board, /!canEdit && feedOpen && mobileFit && <FeedPanel mode="screen"/);
  assert.match(board, /!canEdit && !mobileFit && visitSocial && \(\s*<DeskSocial view=\{visitSocial\}/);
});

test("Feed en piezas: escritor, actualizar, tirar para actualizar, fijados, «posts nuevos», abrir un post; sin Descubrir", () => {
  assert.match(feed, /<QuickPost /);
  assert.match(feed, /aria-label="Actualizar"/);
  assert.match(feed, /Tira para actualizar/);
  assert.match(feed, /Fijado/);
  assert.match(feed, /posts nuevos/);
  assert.match(feed, /<PostGrid /);
  assert.match(feed, /<PostOpen label="Volver al Feed"/);
  // The views the database counts keep their mark on every piece.
  assert.match(feed, /viewKeys\(e\)\.join\(" "\)/);
  assert.match(read("src/components/post/PostGrid.tsx"), /data-seen-id=/);
  assert.doesNotMatch(feed + desk + phone, /<Discover /);
  assert.match(phone, /<FeedPanel mode="screen" embedded /);
});

test("Explorar: buscador, favoritos (con editar), Stickers apagado, orden y grilla", () => {
  assert.match(explore, /Buscar @usuario o nombre/);
  assert.match(explore, /Tus favoritos/);
  assert.match(explore, /"Fijado" : "Fijar"/);
  assert.match(explore, /"Oculto" : "Visible"/);
  // 2026-12-24: Explorar › Stickers apagado (STICKERS_ON): sin pestañas y sin consulta a la base.
  assert.match(read("src/lib/stickerWall.ts"), /STICKERS_ON: boolean = false/);
  assert.match(explore, /\{STICKERS_ON && <div role="tablist" aria-label="Qué explorar"/);
  assert.match(explore, /startTab \|\| !STICKERS_ON\) return "cards"/);
  assert.match(read("src/app/api/stickers/route.ts"), /if \(!STICKERS_ON\) return/);
  assert.match(explore, /EXPLORE_TABS\.map/);
  assert.match(explore, /repeat\(auto-fill, minmax\(148px, 1fr\)\)/);
  // The grid leads: the favorites row is above the sort pills, the pills above the grid.
  const fav = explore.indexOf("Tus favoritos{"), pills = explore.indexOf('aria-label="Ordenar cards"'), grid = explore.indexOf("<ExploreThumb key");
  assert.ok(fav > 0 && fav < pills && pills < grid);
});

test("Etapa 4b: puentes — vista previa desde cards, favoritos, búsqueda y autores; «‹ Feed»", () => {
  assert.match(board, /<ProfilePeekHost /);
  assert.match(read("src/components/explore/ExploreThumb.tsx"), /peekClick\(e, \{ handle: item\.handle/);
  assert.match(explore, /peekClick\(e, \{ handle: s\.handle/);
  assert.match(explore, /peekClick\(e, \{ handle: h\.handle/);
  assert.match(read("src/components/wall/WallParts.tsx"), /onClick=\{peekAuthor\}/);
  const peek = read("src/components/os/ProfilePeek.tsx");
  for (const s of ["Favorito", "Ver su sala", "Escribir en su muro"]) assert.ok(peek.includes(s), s);
  // The profile link keeps working (⌘-clic, other people's rooms): the anchors keep their href.
  assert.match(read("src/components/explore/ExploreThumb.tsx"), /<a href=\{`\/\$\{item\.handle\}`\}/);
  assert.match(phone, /<BridgeBack /);
  assert.match(desk, /<BridgeBack /);
  assert.match(board, /socialFromQuery\(window\.location\.search\)/);
});

test("Etapa 5: perfil ajeno — nada de lo que tenía se perdió", () => {
  const visitor = read("src/components/os/Visitor.tsx");
  // Arriba: volver, @ con insignia Premium (2026-12-10; antes la tilde gratis) / Pro / presencia, ♥, Compartir, ⋯ y Siguiente card.
  for (const t of ["aria-label=\"Volver\"", "PremiumBadge", "ProBadge", "PresenceLabel", "<HeartPill", "Compartir esta card como historia",
    "Copiar link", "Compartir como historia", "Escribir en su muro", "Ver sus boards", "Bloquear persona", "Siguiente card"]) assert.ok(visitor.includes(t), t);
  // Abajo: tu Dock (con cuenta) o «Haz tu myLand gratis» con Explorar (sin cuenta).
  for (const t of ["Haz tu myLand gratis", "Crear el mío", "Entrar", "<DeskDock", "<PhoneDock"]) assert.ok(visitor.includes(t), t);
  assert.match(board, /<VisitorBar /);
  assert.match(board, /<VisitorCta /);
  assert.match(board, /explore=\{<ExploreButton /);
  // Lo viejo ya no está suelto.
  assert.doesNotMatch(board, /<PublicBrandPill|<PresencePill|<AvatarDock|<HeartPill|<FeedButton/);
  // Las salas de chat se borraron (2026-12-15): nada flota en el perfil.
  assert.doesNotMatch(board, /<ProfileRoom /);
});
