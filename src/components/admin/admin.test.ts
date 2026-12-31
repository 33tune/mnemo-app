/** MyLand OS, Etapa 6 (Admin): same 11 sections and actions, new frame. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const panel = readFileSync("src/components/admin/AdminPanel.tsx", "utf8");
const ui = readFileSync("src/components/admin/adminUi.tsx", "utf8");
const page = readFileSync("src/app/admin/page.tsx", "utf8");

test("admin: the 11 sections are all there", () => {
  for (const s of ["Resumen", "Retención", "Comunidad", "En vivo", "Actividad", "Usuarios", "Muros", "Favoritos y visitas", "Espacio", "Reportes", "Historial"])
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
  for (const a of [">Dejar<", ">Borrar<", "<BanButton"]) assert.ok(panel.includes(a), a);
});

test("admin: every action still goes through the admin_* RPCs", () => {
  for (const r of ["admin_ban", "admin_unban", "admin_delete_user", "admin_rename", "admin_moderation_decide", "admin_delete_comment", "admin_remove_resource", "admin_action_log"])
    assert.ok(panel.includes(`"${r}"`) || ui.includes(`"${r}"`), r);
});

test("admin: the middleware renews the session there, and a database error is not a 404", () => {
  assert.match(readFileSync("middleware.ts", "utf8"), /matcher: \[[^\]]*"\/admin"/);
  assert.match(page, /if \(error\)/);
});
