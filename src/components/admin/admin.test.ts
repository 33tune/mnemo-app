/** MyLand OS, Etapa 6 (Admin): same sections and actions, new frame. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bulkOk, canDelete, goneDay, okLabel, sortTodo, type ImgRow } from "./imageReview";

const panel = readFileSync("src/components/admin/AdminPanel.tsx", "utf8");
const ui = readFileSync("src/components/admin/adminUi.tsx", "utf8");
const page = readFileSync("src/app/admin/page.tsx", "utf8");

test("admin: the 11 sections are all there", () => {
  for (const s of ["Resumen", "Retención", "Comunidad", "En vivo", "Actividad", "Usuarios", "Muros", "Favoritos y visitas", "Espacio", "Reportes", "Historial", "Imágenes"])
    assert.ok(panel.includes(`"${s}"]`), s);
});

test("admin: 404 for anyone who isn't an admin", () => {
  assert.match(page, /if \(!user\) notFound\(\)/);
  assert.match(page, /is_admin/);
});

test("admin: sidebar of 220 px on desktop, chips on the phone", () => {
  assert.match(panel, /220px minmax\(0, 1fr\)/);
  assert.match(panel, /min-width: 900px/);
  assert.match(panel, /overflowX: "auto"/);
});

test("admin: ban asks the reason; delete asks the @; reports blurred until Ver", () => {
  assert.match(panel, /action="Banear" color=\{C\.amber\} disabled=\{!val\.trim\(\)\}/);
  assert.match(panel, /disabled=\{val !== \(u\.handle \?\? "ELIMINAR"\)\}/);
  assert.match(ui, /filter: shown \? "none" : "blur\(18px\)"/);
  assert.match(ui, /disabled=\{!why\.trim\(\) \|\| busy\}/);
  assert.ok(panel.includes(">Borrar post<") && panel.includes("<BanButton"));
});

test("admin: every action still goes through the admin_* RPCs", () => {
  for (const r of ["admin_ban", "admin_unban", "admin_delete_user", "admin_rename", "admin_delete_comment", "admin_remove_resource", "admin_action_log"])
    assert.ok(panel.includes(`"${r}"`) || ui.includes(`"${r}"`), r);
});

test("admin: the middleware renews the session there, and a database error is not a 404", () => {
  assert.match(readFileSync("middleware.ts", "utf8"), /matcher: \[[^\]]*"\/admin"/);
  assert.match(page, /if \(error\)/);
});

/** Admin › Imágenes (2027-01-02): nothing is deleted before the admin sees it. */
const row = (o: Partial<ImgRow>): ImgRow => ({ id: "a", kind: "room", owner_id: "u", handle: "x", banned: false, ban_reason: null, verdict: "nude", action: "delete", scores: null,
  state: "held", bucket: "moderation-hold", path: "a", light: "a", src: null, at: "2027-01-01T00:00:00Z", reviewed_at: null, strikes: 1, ...o });

test("images: the green button says what it does", () => {
  assert.equal(okLabel(row({ state: "blur", bucket: "canvas-assets" })), "Está bien");
  assert.equal(okLabel(row({})), "Devolver");
  assert.equal(okLabel(row({ action: "ban", banned: true, ban_reason: "Moderación automática: contenido extremo" })), "Devolver y desbanear");
  assert.equal(okLabel(row({ action: "ban", banned: true, ban_reason: "spam" })), "Devolver");
  assert.equal(okLabel(row({ kind: "post" })), "Visto");
  assert.equal(okLabel(row({ state: "deleted", bucket: null })), null);
  assert.ok(!canDelete(row({ kind: "post" })) && !canDelete(row({ state: "deleted" })) && canDelete(row({ state: "ok" })));
});

test("images: «las demás están bien» leaves bans out, and bans come first", () => {
  const list = [row({ id: "1", at: "2027-01-03T00:00:00Z" }), row({ id: "2", action: "ban", banned: true }), row({ id: "3", state: "blur" })];
  assert.deepEqual(bulkOk(list).map(r => r.id), ["1", "3"]);
  assert.deepEqual(sortTodo(list).map(r => r.id), ["2", "1", "3"]);
  assert.equal(goneDay(row({ state: "deleted", reviewed_at: "2027-01-01T00:00:00Z" }))?.toISOString(), "2027-01-31T00:00:00.000Z");
  assert.equal(goneDay(row({ state: "deleted", bucket: null, reviewed_at: "2027-01-01T00:00:00Z" })), null);
});

test("images: the functions move files to the private bucket; only the database decides what goes for good", () => {
  const mod = readFileSync("supabase/functions/moderate-images/index.ts", "utf8"), post = readFileSync("supabase/functions/post-image/index.ts", "utf8");
  assert.doesNotMatch(mod, /from\(BUCKET\)\.remove/);
  assert.match(mod, /destinationBucket: m\.to/);
  assert.match(post, /await keep\(id, row\.ext\); await remove/);
});
