/**
 * MyLand OS — Etapa 2 (shell). Lógica pura del Dock, la barra de menú y los atajos, sin React, para poder probarla.
 * Los íconos son trazos de 24×24 (trazo 2), dibujados para myLand; los colores de cada ícono viven en
 * src/styles/myland-os.css (`[data-app]`).
 */

/** Trazos de los íconos del shell (Dock, Vos, menús). */
export const SHELL_ICON = {
  home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
  social: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.5-5 5-5s5 2 5 5M11 20c0-3 2.5-5 5-5s5 2 5 5",
  edit: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3",
  feed: "M5 4h14v7H5zM5 14h14v6H5z",
  explore: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  rooms: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  widgets: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13v7M13 16.5h7",
  bell: "M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
  copy: "M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  share: "M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  note: "M12 5v14M5 12h14",
  wall: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  sun: "M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
  store: "M5 8h14l-1 12H6L5 8zM9 8V6.5a3 3 0 0 1 6 0V8",
  star: "M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z",
  bug: "M9 9h6v8a3 3 0 0 1-6 0zM12 9V6M9 6l-2-2M15 6l2-2M5 13h4M15 13h4M5 18l3-1M19 18l-3-1",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5",
  guide: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 17h.01M9.1 9a3 3 0 1 1 4.2 2.7c-.8.4-1.3 1.1-1.3 2V14",
  legal: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  fav: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  post: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4M14 20h6",
  badge: "M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.5l.9 1.7 1.9.3-1.4 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z",
  invite: "M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c.8-4 3.5-6 7-6s6.2 2 7 6M18.5 7.5v6M15.5 10.5h6",
} as const;
export type ShellIcon = keyof typeof SHELL_ICON;

/** Número de avisos en una insignia: nunca más de dos caracteres. */
export function badgeText(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  return n > 9 ? "9+" : String(Math.floor(n));
}

/** Dock del celular: siempre 4, en este orden (README › Navegación). */
export type PhoneDockId = "inicio" | "social" | "editar" | "vos";
export const PHONE_DOCK: readonly { id: PhoneDockId; label: string; icon: ShellIcon; quick: boolean }[] = [
  { id: "inicio", label: "Inicio", icon: "home", quick: false },
  { id: "social", label: "Social", icon: "social", quick: true },
  { id: "editar", label: "Editar", icon: "edit", quick: false },
  { id: "vos", label: "Vos", icon: "user", quick: true },
];
/** Mantener apretado: 450 ms (como el «mantener» del sistema). Moverse más de 10 px lo cancela. */
export const LONG_PRESS_MS = 450;
export const LONG_PRESS_SLOP = 10;

/** Dock de la compu: 3 principales | accesos directos. */
export type DeskDockId = "inicio" | "social" | "editar" | "post" | "feed" | "explorar" | "muro" | "favoritos" | "avisos" | "widgets" | "insignias" | "invitar";
export type DeskDockItem = { id: DeskDockId; label: string; icon: ShellIcon; tip: string; main: boolean };
export function deskDockItems(opts: { widgets: boolean; mac: boolean; badges?: boolean }): DeskDockItem[] {
  const k = (mac: string, pc: string) => (opts.mac ? mac : pc);
  const all: (DeskDockItem & { when?: boolean })[] = [
    { id: "inicio", label: "Inicio", icon: "home", tip: "Inicio · tu sala", main: true },
    { id: "social", label: "Social", icon: "social", tip: `Social · ${k("⌥1", "Alt+1")}`, main: true },
    { id: "editar", label: "Editar", icon: "edit", tip: `Editar · ${k("⌘E", "Ctrl+E")}`, main: true },
    { id: "post", label: "Post", icon: "post", tip: `Escribe y diseña un post · ${k("⌥N", "Alt+N")}`, main: false },
    { id: "feed", label: "Feed", icon: "feed", tip: "Feed", main: false },
    { id: "explorar", label: "Explorar", icon: "explore", tip: "Explorar", main: false },
    { id: "muro", label: "Mi muro", icon: "wall", tip: `Da vuelta tu card · ${k("⌥N", "Alt+N")} para escribir`, main: false },
    { id: "favoritos", label: "Favoritos", icon: "fav", tip: "Tus favoritos", main: false },
    { id: "avisos", label: "Avisos", icon: "bell", tip: `Avisos · ${k("⌥2", "Alt+2")}`, main: false },
    { id: "widgets", label: "Widgets", icon: "widgets", tip: "Widgets de tu sala", main: false, when: opts.widgets },
    { id: "insignias", label: "Insignias", icon: "badge", tip: "Tus insignias", main: false, when: !!opts.badges },
    { id: "invitar", label: "Invitar", icon: "invite", tip: "Tu link de visita", main: false, when: !!opts.badges },
  ];
  return all.filter(i => i.when !== false).map(({ when: _w, ...i }) => i);
}

/**
 * Atajos del shell en la compu. Los del README que el navegador se reserva (⌘N, ⌘1, ⌘2, ⇧⌘Q, ⌥⌘W) no se pueden
 * atrapar, así que van con ⌥ (Alt). Se lee `code` y no `key`: en Mac ⌥N escribe «˜».
 */
export type ShellShortcut = "editor" | "copyLink" | "compose" | "social" | "notices" | "closeAll";
export type KeyLike = { key?: string; code?: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };
export function matchShellShortcut(e: KeyLike, mac: boolean): ShellShortcut | null {
  const cmd = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  const code = e.code ?? "";
  // El autocompletado del navegador y algunas extensiones mandan un keydown sin `key` (Sentry 1J, 2026-12-31).
  const key = (e.key ?? "").toLowerCase();
  if (cmd && !e.altKey && !e.shiftKey && (code === "KeyE" || key === "e")) return "editor";
  if (cmd && !e.altKey && e.shiftKey && (code === "KeyC" || key === "c")) return "copyLink";
  if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
    if (code === "KeyN") return "compose";
    if (code === "Digit1") return "social";
    if (code === "Digit2") return "notices";
    if (code === "KeyW") return "closeAll";
  }
  return null;
}
/** Si el foco está escribiendo, los atajos de una letra no se roban la tecla (los de ⌘ sí funcionan). */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT") {
    const t = ((el as HTMLInputElement).type || "text").toLowerCase();
    return !["button", "checkbox", "radio", "range", "submit", "reset", "color", "file"].includes(t);
  }
  return tag === "TEXTAREA" || tag === "SELECT" || (el as HTMLElement).isContentEditable === true;
}

/** Barra de menú: a qué menú pasa ← / → (da la vuelta). */
export function menuStep(index: number, dir: 1 | -1, count: number): number {
  if (count <= 0) return 0;
  return (((index + dir) % count) + count) % count;
}
/** Dentro de un menú: ↑ / ↓ / Inicio / Fin saltando los separadores (índices desactivados). */
export function menuItemKey(index: number, key: string, enabled: readonly boolean[]): number {
  const n = enabled.length;
  if (!n || !enabled.some(Boolean)) return -1;
  const find = (from: number, dir: 1 | -1) => {
    for (let s = 0, i = from; s < n; s++, i = (((i + dir) % n) + n) % n) if (enabled[i]) return i;
    return -1;
  };
  if (key === "Home") return find(0, 1);
  if (key === "End") return find(n - 1, -1);
  if (key === "ArrowDown") return find(index < 0 ? 0 : (index + 1) % n, 1);
  if (key === "ArrowUp") return find(index < 0 ? n - 1 : (index - 1 + n) % n, -1);
  return index;
}

/** El link público de alguien. */
export function profileUrl(handle: string): string {
  return `https://www.myland.lol/${handle.replace(/^@/, "")}`;
}
/** Copiar texto al portapapeles (con el respaldo viejo para navegadores sin permiso). */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* sin portapapeles */ }
    t.remove();
    return ok;
  }
}
