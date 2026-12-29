"use client";
/**
 * /dev/os — Etapa 2: el shell (Dock del celular y de la compu, barra de menú, Vos, acciones de Inicio) con datos de
 * prueba, para verlo sin iniciar sesión. Las acciones de verdad (avisos, muro, Pro…) solo muestran un aviso.
 */
import React, { useState } from "react";
import { MlButton } from "@/ui/os";
import { PhoneDock, PHONE_DOCK_H } from "@/components/os/PhoneDock";
import { DeskDock, DESK_DOCK_H } from "@/components/os/DeskDock";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { VosPanel, useLang } from "@/components/os/VosPanel";
import { HomeActions } from "@/components/os/HomeActions";
import { ShellToasts, shellToast } from "@/components/os/ShellToast";
import { useShellShortcuts } from "@/components/os/useShellShortcuts";
import { useEditorTheme } from "@/lib/useEditorTheme";
import { gfFromEditor } from "@/lib/gfTheme";
import type { DeskDockId, PhoneDockId } from "@/components/os/shellLogic";

type Mode = null | "phone" | "desk";

export function ShellDemo() {
  const [mode, setMode] = useState<Mode>(null);
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--ml-s4)" }}>
        <MlButton variant="secondary" onClick={() => setMode("phone")}>Ver el shell del celular</MlButton>
        <MlButton variant="secondary" onClick={() => setMode("desk")}>Ver el shell de la compu</MlButton>
      </div>
      {mode === "phone" && <PhoneShell onExit={() => setMode(null)} />}
      {mode === "desk" && <DeskShell onExit={() => setMode(null)} />}
    </>
  );
}

const noop = (what: string) => () => shellToast(`(prueba) ${what}`);
const vosDemo = {
  handle: "nico", name: "LuxetVeritas", avatarUrl: "/logo.webp", unread: 3, proLabel: "Gratis",
  onNotices: noop("Avisos"), onCompose: noop("Escribir en mi muro"), onPro: noop("Estudio Pro"), onStore: noop("Store"), onGuide: noop("Guía"),
  onNews: (w: "discord") => shellToast(`(prueba) Novedades: ${w}`), onBug: noop("Reportar un error"),
  onLogout: noop("Salir"), onCopyLink: noop("Copiar link"), onShare: noop("Compartir como historia"),
};

function Backdrop({ children, onExit }: { children: React.ReactNode; onExit: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147480000, background: "radial-gradient(ellipse at 50% 30%, #5b3a8a, #1a1022 70%)" }}>
      <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={onExit}
        style={{ position: "fixed", top: 40, right: 14, zIndex: 2147481300 }}>Salir de la prueba</button>
      {children}
    </div>
  );
}

function PhoneShell({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<PhoneDockId>("inicio");
  return (
    <Backdrop onExit={onExit}>
      {tab === "inicio" && <HomeActions handle="nico" bottom={PHONE_DOCK_H} onShareStory={noop("Compartir como historia")} onNote={noop("Nota")} live />}
      {tab === "vos" && <VosPanel mode="screen" bottom={PHONE_DOCK_H} {...vosDemo} />}
      {(tab === "social" || tab === "editar") && (
        <p className="ml" style={{ position: "fixed", top: "40%", left: 0, right: 0, textAlign: "center", font: "var(--ml-t-title3)", color: "#fff" }}>
          {tab === "social" ? "Social (Feed · Explorar · Salas) necesita una cuenta" : "Editar abre el Estudio (sin Dock)"}
        </p>
      )}
      <PhoneDock active={tab} onGo={setTab} unread={3} avatarUrl="/logo.webp"
        quick={{
          social: [{ label: "Feed", run: () => setTab("social") }, { label: "Explorar", run: () => setTab("social") }, { label: "Salas", run: () => setTab("social") }, { label: "Avisos", badge: 3, run: noop("Avisos") }],
          vos: [{ label: "Escribir en mi muro", run: noop("Escribir en mi muro") }, { label: "Copiar mi link", run: noop("Copiar mi link") }, { label: "Ver mi perfil público", run: noop("Ver mi perfil público") }],
        }} />
      <ShellToasts />
    </Backdrop>
  );
}

function DeskShell({ onExit }: { onExit: () => void }) {
  const [open, setOpen] = useState<Partial<Record<DeskDockId, boolean>>>({ inicio: true });
  const [vos, setVos] = useState(false);
  const [theme, setTheme] = useEditorTheme();
  const [lang, setLang] = useLang();
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const mk = (a: string, b: string) => (mac ? a : b);
  useShellShortcuts(true, mac, s => shellToast(`(prueba) atajo: ${s}`));
  const menus: MenuDef[] = [
    { label: "myLand", logo: true, items: [{ label: "Acerca de myLand", run: () => shellToast("myLand · tu rincón de internet") }, { label: "Novedades", run: noop("Novedades") }, { label: "myLand Pro…", run: noop("myLand Pro") }, "sep", { label: "Salir", run: onExit }] },
    { label: "Archivo", items: [{ label: "Copiar mi link", keys: mk("⇧⌘C", "Ctrl+Shift+C"), run: noop("Copiar mi link") }, { label: "Compartir como historia", run: noop("Compartir como historia") }, { label: "Ver mi perfil público", run: noop("Ver mi perfil público") }] },
    { label: "Editar", items: [{ label: "Abrir el editor", keys: mk("⌘E", "Ctrl+E"), run: noop("Abrir el editor") }, { label: "Escribir en mi muro", keys: mk("⌥N", "Alt+N"), run: noop("Escribir en mi muro") }] },
    { label: "Ver", items: [{ label: "Social", keys: mk("⌥1", "Alt+1"), run: noop("Social") }, { label: "Avisos", keys: mk("⌥2", "Alt+2"), run: noop("Avisos") }, "sep",
      { label: "Modo oscuro", checked: gfFromEditor(theme) === "dark", run: () => setTheme("limeDark") }, { label: "Modo claro", checked: gfFromEditor(theme) === "light", run: () => setTheme("limeLight") }, "sep",
      { label: "Español", checked: lang === "es", run: () => setLang("es") }, { label: "English", checked: lang === "en", run: () => setLang("en") }] },
    { label: "Ventana", items: [{ label: "Vos", run: () => setVos(true) }, "sep", { label: "Cerrar todas", keys: mk("⌥W", "Alt+W"), run: () => { setVos(false); setOpen({ inicio: true }); } }] },
    { label: "Ayuda", items: [{ label: "Guía", run: noop("Guía") }, { label: "Reportar un error", run: noop("Reportar un error") }, { label: "Términos y privacidad", run: noop("Términos") }] },
  ];
  return (
    <Backdrop onExit={onExit}>
      <MenuBar menus={menus} unread={3} onBell={noop("Avisos")} status={{ label: "En vivo", tone: "live" }} avatarUrl="/logo.webp" avatarOpen={vos} onAvatar={() => setVos(v => !v)} />
      <DeskDock mac={mac} widgets unread={3} open={open} onRun={id => { shellToast(`(prueba) ${id}`); setOpen(o => (id === "inicio" ? { inicio: true } : { ...o, inicio: false, [id]: !o[id] })); }} />
      {vos && <VosPanel mode="dock" top={MENU_BAR_H + 12} bottom={DESK_DOCK_H + 18} onClose={() => setVos(false)} {...vosDemo} />}
      <ShellToasts bottom={DESK_DOCK_H + 18} />
    </Backdrop>
  );
}
