"use client";
/**
 * v6 Fase 3 (2026-12-07) — la barra de menú de la compu (handoff 4i / 7e).
 * 30 px de vidrio oscuro arriba de todo: logo · myLand · Archivo · Editar ·
 * Ver · Comunidad · Widgets · Pro · Ayuda; a la derecha el estado (En vivo ·
 * guardado), la campana de avisos (desplegable de 380 px), "Buscar ⌘K" y la
 * hora. Reemplaza las cápsulas del editor ancho: todo lo que tenían
 * (deshacer, rehacer, tema, vista previa, compartir, publicar, salir) está en
 * algún menú. ⌘K abre la paleta (acciones, personas y ajustes de la card).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublishState } from "@/types";
import { V6Icon, type V6IconName } from "@/components/v6/icons";
import { useEditorTheme } from "@/lib/useEditorTheme";
import { EDITOR_THEMES, type EditorTheme } from "@/lib/editorTheme";
import { useUnreadActivity } from "@/hooks/useWall";
import { NoticesList } from "@/components/wall/Notices";
import { cleanSearchQuery, type SearchHit } from "@/lib/userSearch";
import { normalizeSearch, type SettingHit } from "@/lib/settingsIndex";

export const MENUBAR_H = 30;

const THEME_LABEL: Record<EditorTheme, string> = { dark: "Oscuro", light: "Claro", og: "OG", limeDark: "myLand oscuro", limeLight: "myLand claro" };
const DISCORD = "https://discord.gg/jDknjJWbv";

export interface MenuItem {
  label: string;
  kbd?: string;
  icon?: V6IconName;
  onClick?: () => void;
  href?: string;
  newTab?: boolean;
  disabled?: boolean;
  checked?: boolean;
  badge?: number;
  sep?: boolean;
}

export interface MenuBarProps {
  handle: string;
  mac: boolean;
  publishState?: PublishState;
  onPublish?: () => void;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  previewHref?: string;
  onShare?: () => void;
  onLogout?: () => void;
  onEditCard: () => void;
  onAdd: () => void;
  onLayers: () => void;
  onRoom: () => void;
  onSelect: () => void;
  onFindSetting: () => void;
  onExplore: () => void;
  onFeed: () => void;
  feedCount: number;
  onWall: () => void;
  onWidgets?: () => void;
  onPro: () => void;
  onRooms?: () => void;
  /** Ajustes de la card que ⌘K puede buscar. */
  settings?: { hits: readonly SettingHit[]; label: (h: SettingHit) => string; go: (h: SettingHit) => void };
  /** Abre la paleta desde afuera (cambia el número = se abre). */
  paletteSeq?: number;
}

function Clock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const tick = () => setT(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="v6-mb__clock" suppressHydrationWarning>{t}</span>;
}

function typing(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
}

export default function MenuBar(p: MenuBarProps) {
  const [theme, setTheme] = useEditorTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [bell, setBell] = useState(false);
  const [palette, setPalette] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const unread = useUnreadActivity(true);
  const barRef = useRef<HTMLDivElement>(null);
  const cmd = p.mac ? "⌘" : "Ctrl+";
  const pRef = useRef(p);
  pRef.current = p;

  useEffect(() => { if (p.paletteSeq) setPalette(true); }, [p.paletteSeq]);

  // Cerrar menús con un clic afuera.
  useEffect(() => {
    if (!open && !bell) return;
    const onDown = (e: PointerEvent) => { if (!barRef.current?.contains(e.target as Node)) { setOpen(null); setBell(false); } };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, bell]);

  // Atajos globales: ⌘K paleta, ⌘E Explorar, ⌘F Feed, M muro, Esc cierra.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && !e.altKey && !e.shiftKey && k === "k") { e.preventDefault(); e.stopPropagation(); setOpen(null); setBell(false); setPalette(v => !v); return; }
      if (e.key === "Escape" && (open || bell || keysOpen)) { e.preventDefault(); e.stopPropagation(); setOpen(null); setBell(false); setKeysOpen(false); return; }
      if (typing(e.target)) return;
      if (mod && !e.altKey && !e.shiftKey && k === "e") { e.preventDefault(); pRef.current.onExplore(); return; }
      if (mod && !e.altKey && !e.shiftKey && k === "f") { e.preventDefault(); pRef.current.onFeed(); return; }
      if (!mod && !e.altKey && !e.shiftKey && k === "m" && !palette) { e.preventDefault(); pRef.current.onWall(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, bell, keysOpen, palette]);

  const menus: { key: string; label: string; bold?: boolean; items: MenuItem[] }[] = [
    { key: "myland", label: "myLand", bold: true, items: [
      { label: "Ver mi perfil público", icon: "eye", href: p.previewHref, newTab: true, disabled: !p.previewHref },
      { label: "Copiar mi link", icon: "link", onClick: () => { void navigator.clipboard?.writeText(`${location.origin}/${p.handle}`).then(() => undefined, () => undefined); } },
      { sep: true, label: "" },
      { label: "myLand Pro", icon: "star", href: "/pro" },
      { sep: true, label: "" },
      { label: "Salir", icon: "logout", onClick: p.onLogout, disabled: !p.onLogout },
    ] },
    { key: "archivo", label: "Archivo", items: [
      { label: "Vista previa", icon: "eye", href: p.previewHref, newTab: true, disabled: !p.previewHref },
      { label: "Compartir como historia", icon: "share", onClick: p.onShare, disabled: !p.onShare },
      { sep: true, label: "" },
      { label: p.publishState === "pending" || p.publishState === "publishing" ? "Guardar ahora" : "Todo guardado", icon: "check", onClick: p.onPublish, disabled: p.publishState !== "pending" },
    ] },
    { key: "editar", label: "Editar", items: [
      { label: "Deshacer", icon: "undo", kbd: `${cmd}Z`, onClick: p.onUndo, disabled: !p.canUndo },
      { label: "Rehacer", icon: "redo", kbd: p.mac ? "⇧⌘Z" : "Ctrl+Y", onClick: p.onRedo, disabled: !p.canRedo },
      { sep: true, label: "" },
      { label: "Editar mi card", icon: "card", onClick: p.onEditCard },
      { label: "Seleccionar", icon: "move", kbd: "V", onClick: p.onSelect },
      { label: "Agregar", icon: "plus", kbd: "A", onClick: p.onAdd },
      { label: "Buscar un ajuste", icon: "search", kbd: "/", onClick: p.onFindSetting },
    ] },
    { key: "ver", label: "Ver", items: [
      ...EDITOR_THEMES.map(t => ({ label: THEME_LABEL[t], checked: theme === t, onClick: () => setTheme(t) })),
      { sep: true, label: "" },
      { label: "Capas", icon: "layers" as V6IconName, kbd: "L", onClick: p.onLayers },
      { label: "Fondo de la sala", icon: "paint" as V6IconName, onClick: p.onRoom },
      { label: "Mi muro", icon: "wall" as V6IconName, kbd: "M", onClick: p.onWall },
    ] },
    { key: "comunidad", label: "Comunidad", items: [
      { label: "Explorar", icon: "discover", kbd: `${cmd}E`, onClick: p.onExplore },
      { label: "Feed", icon: "feed", kbd: `${cmd}F`, onClick: p.onFeed, badge: p.feedCount },
      { label: "Avisos", icon: "bell", onClick: () => { setOpen(null); setBell(true); }, badge: unread },
      ...(p.onRooms ? [{ label: "Abrir una sala de chat", icon: "chat" as V6IconName, onClick: p.onRooms }] : []),
      { sep: true, label: "" },
      { label: "Comunidad en Discord", icon: "globe", href: DISCORD, newTab: true },
    ] },
    ...(p.onWidgets ? [{ key: "widgets", label: "Widgets", items: [{ label: "Abrir Widgets", icon: "widgets" as V6IconName, onClick: p.onWidgets }] }] : []),
    { key: "pro", label: "Pro", items: [
      { label: "Estudio Pro", icon: "sparkles", onClick: p.onPro },
      { label: "Planes y precios", icon: "star", href: "/pro" },
    ] },
    { key: "ayuda", label: "Ayuda", items: [
      { label: "Buscar", icon: "search", kbd: `${cmd}K`, onClick: () => setPalette(true) },
      { label: "Atajos de teclado", icon: "help", onClick: () => setKeysOpen(true) },
      { sep: true, label: "" },
      { label: "Comunidad en Discord", icon: "globe", href: DISCORD, newTab: true },
      { label: "Términos", href: "/terminos", newTab: true },
      { label: "Privacidad", href: "/privacidad", newTab: true },
      { label: "Reembolsos", href: "/reembolsos", newTab: true },
    ] },
  ];

  const ps = p.publishState;
  const saving = ps === "pending" || ps === "publishing";

  return (
    <>
      <div ref={barRef} className="v6-mb" data-mnemo-ui="" data-export-skip="" role="menubar" aria-label="Menú de myLand">
        <img src="/logo.webp" alt="" width={18} height={18} draggable={false} className="v6-mb__logo" />
        {menus.map(m => (
          <div key={m.key} className="v6-mb__menu">
            <button type="button" role="menuitem" aria-haspopup="true" aria-expanded={open === m.key}
              className={`v6-mb__top${m.bold ? " v6-mb__top--bold" : ""}`} data-open={open === m.key || undefined}
              onClick={() => { setBell(false); setOpen(o => (o === m.key ? null : m.key)); }}
              onMouseEnter={() => { if (open && open !== m.key) setOpen(m.key); }}>
              {m.label}
            </button>
            {open === m.key && <MenuList items={m.items} onDone={() => setOpen(null)} />}
          </div>
        ))}
        <span className="v6-mb__fill" />
        {ps !== undefined && (
          <button type="button" className="v6-mb__status" data-tour="publish" data-saving={saving || undefined} onClick={ps === "pending" ? p.onPublish : undefined}
            title={saving ? "Guardando tus cambios" : "Tu sala está en vivo y guardada"}>
            <span className="v6-mb__gem" aria-hidden="true" />
            {saving ? "Guardando…" : "En vivo · guardado"}
          </button>
        )}
        <div className="v6-mb__menu">
          <button type="button" className="v6-mb__icon" aria-label={unread ? `Avisos, ${unread} nuevos` : "Avisos"} aria-expanded={bell} data-open={bell || undefined}
            onClick={() => { setOpen(null); setBell(b => !b); }}>
            <V6Icon name="bell" size={15} />
            {unread > 0 && <span className="v6-mb__badge">{unread > 9 ? "9+" : unread}</span>}
          </button>
          {bell && (
            <div className="v6-mb__bell" role="dialog" aria-label="Avisos">
              <div className="v6-mb__bellhead">Avisos</div>
              <div className="v6-mb__bellbody"><NoticesList newTab unread={unread} /></div>
            </div>
          )}
        </div>
        <button type="button" className="v6-mb__search" onClick={() => { setOpen(null); setBell(false); setPalette(true); }}>
          <V6Icon name="search" size={13} />
          <span>Buscar</span>
          <kbd>{cmd}K</kbd>
        </button>
        <Clock />
      </div>
      {palette && <CommandPalette cmd={cmd} menus={menus} settings={p.settings} onClose={() => setPalette(false)} />}
      {keysOpen && <KeysDialog cmd={cmd} mac={p.mac} onClose={() => setKeysOpen(false)} />}
    </>
  );
}

function MenuList({ items, onDone }: { items: MenuItem[]; onDone: () => void }) {
  return (
    <div className="v6-mb__drop" role="menu">
      {items.map((it, i) => it.sep
        ? <div key={`s${i}`} className="v6-mb__sep" role="separator" />
        : <MenuRow key={it.label + i} it={it} onDone={onDone} />)}
    </div>
  );
}

function MenuRow({ it, onDone }: { it: MenuItem; onDone: () => void }) {
  const inner = (
    <>
      <span className="v6-mb__ico" aria-hidden="true">
        {it.checked ? <V6Icon name="check" size={14} /> : it.icon ? <V6Icon name={it.icon} size={14} /> : null}
      </span>
      <span className="v6-mb__lbl">{it.label}</span>
      {!!it.badge && <span className="v6-mb__rbadge">{it.badge > 99 ? "99+" : it.badge}</span>}
      {it.kbd && <span className="v6-mb__kbd">{it.kbd}</span>}
    </>
  );
  if (it.href && !it.disabled) {
    return (
      <a role="menuitem" className="v6-mb__row" href={it.href} target={it.newTab ? "_blank" : undefined} rel={it.newTab ? "noopener noreferrer" : undefined}
        onClick={() => onDone()}>{inner}</a>
    );
  }
  return (
    <button type="button" role={it.checked !== undefined ? "menuitemradio" : "menuitem"} aria-checked={it.checked} className="v6-mb__row"
      aria-disabled={it.disabled || undefined}
      onClick={() => { if (it.disabled) return; onDone(); it.onClick?.(); }}>{inner}</button>
  );
}

// ── ⌘K ──────────────────────────────────────────────────────────────────────

type PaletteRow =
  | { kind: "action"; it: MenuItem; group: string }
  | { kind: "person"; hit: SearchHit }
  | { kind: "setting"; hit: SettingHit; label: string };

function CommandPalette({ cmd, menus, settings, onClose }: {
  cmd: string;
  menus: { key: string; label: string; items: MenuItem[] }[];
  settings?: MenuBarProps["settings"];
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<SearchHit[]>([]);
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);

  const query = cleanSearchQuery(q);
  useEffect(() => {
    if (!query) { setPeople([]); return; }
    const my = ++seq.current;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
        .then(r => r.json())
        .then((d: { results?: SearchHit[] }) => { if (my === seq.current) setPeople((d.results ?? []).slice(0, 6)); })
        .catch(() => undefined);
    }, 220);
    return () => { window.clearTimeout(t); ctrl.abort(); };
  }, [query]);

  const rows = useMemo<PaletteRow[]>(() => {
    const n = normalizeSearch(q);
    const seen = new Set<string>();
    const actions: PaletteRow[] = [];
    for (const m of menus) for (const it of m.items) {
      if (it.sep || it.disabled || seen.has(it.label)) continue;
      if (n && !normalizeSearch(`${it.label} ${m.label}`).includes(n)) continue;
      seen.add(it.label);
      actions.push({ kind: "action", it, group: m.label });
    }
    const FIRST = ["Editar mi card", "Explorar", "Feed", "Avisos", "Agregar", "Estudio Pro", "Buscar un ajuste", "Vista previa", "Compartir como historia", "Atajos de teclado"];
    const rank = (r: PaletteRow) => { const i = r.kind === "action" ? FIRST.indexOf(r.it.label) : -1; return i < 0 ? 99 : i; };
    const ordered = n ? actions : actions.filter(r => rank(r) < 99).sort((a, b) => rank(a) - rank(b));
    const out: PaletteRow[] = ordered.slice(0, n ? 8 : 10);
    out.push(...people.map(hit => ({ kind: "person" as const, hit })));
    if (n && settings) {
      const hs = settings.hits.filter(h => normalizeSearch(`${h.label ?? ""} ${h.tile ?? ""} ${h.card} ${settings.label(h)}`).includes(n)).slice(0, 6);
      out.push(...hs.map(hit => ({ kind: "setting" as const, hit, label: settings.label(hit) })));
    }
    return out;
  }, [q, menus, people, settings]);
  useEffect(() => { setSel(0); }, [q, people.length]);

  const run = (r: PaletteRow | undefined) => {
    if (!r) return;
    onClose();
    if (r.kind === "action") {
      if (r.it.href) { if (r.it.newTab) window.open(r.it.href, "_blank", "noopener"); else window.location.href = r.it.href; }
      else r.it.onClick?.();
    } else if (r.kind === "person") window.open(`/${r.hit.handle}`, "_blank", "noopener");
    else settings?.go(r.hit);
  };

  let lastGroup = "";
  return (
    <div className="v6-cmdk__scrim" data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="v6-cmdk" role="dialog" aria-label="Buscar">
        <div className="v6-cmdk__field">
          <V6Icon name="search" size={17} />
          <input ref={inputRef} value={q} placeholder="Busca ajustes, personas y acciones" aria-label="Buscar" autoComplete="off" spellCheck={false}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
              else if (e.key === "ArrowDown") { e.preventDefault(); setSel(s => Math.min(rows.length - 1, s + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); run(rows[sel]); }
            }} />
          <kbd>esc</kbd>
        </div>
        <div className="v6-cmdk__list" role="listbox">
          {!rows.length && <p className="v6-cmdk__empty">{query ? "Nada con ese nombre." : `Escribe para buscar · ${cmd}K abre esto donde estés`}</p>}
          {rows.map((r, i) => {
            const group = r.kind === "action" ? "Acciones" : r.kind === "person" ? "Personas" : "Ajustes de tu card";
            const head = group !== lastGroup ? <div className="v6-cmdk__group">{group}</div> : null;
            lastGroup = group;
            return (
              <div key={i}>
                {head}
                <button type="button" role="option" aria-selected={i === sel} className="v6-cmdk__row" data-sel={i === sel || undefined}
                  onMouseEnter={() => setSel(i)} onClick={() => run(r)}>
                  {r.kind === "person" ? (
                    <>
                      <span className="v6-cmdk__av" style={{ borderRadius: r.hit.pfpRadius, background: r.hit.bg, color: r.hit.nameColor }}>
                        {r.hit.photo ? <img src={r.hit.photo} alt="" /> : (r.hit.name || r.hit.handle).slice(0, 1).toUpperCase()}
                      </span>
                      <span className="v6-cmdk__lbl" data-no-i18n="">{r.hit.name || r.hit.handle}</span>
                      <span className="v6-cmdk__meta" data-no-i18n="">@{r.hit.handle}</span>
                    </>
                  ) : r.kind === "setting" ? (
                    <>
                      <span className="v6-cmdk__ico"><V6Icon name="sliders" size={15} /></span>
                      <span className="v6-cmdk__lbl">{r.hit.label ?? r.hit.card}</span>
                      <span className="v6-cmdk__meta">{`${r.label} › ${r.hit.card}`}</span>
                    </>
                  ) : (
                    <>
                      <span className="v6-cmdk__ico">{r.it.icon ? <V6Icon name={r.it.icon} size={15} /> : null}</span>
                      <span className="v6-cmdk__lbl">{r.it.label}</span>
                      {r.it.kbd ? <span className="v6-cmdk__kbd">{r.it.kbd}</span> : <span className="v6-cmdk__meta">{r.group}</span>}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KeysDialog({ cmd, mac, onClose }: { cmd: string; mac: boolean; onClose: () => void }) {
  const rows: [string, string][] = [
    [`${cmd}K`, "Buscar ajustes, personas y acciones"],
    [`${cmd}E`, "Explorar"],
    [`${cmd}F`, "Feed"],
    ["M", "Abrir mi muro"],
    [`${cmd}Z`, "Deshacer"],
    [mac ? "⇧⌘Z" : "Ctrl+Y", "Rehacer"],
    ["V", "Seleccionar"],
    ["A", "Agregar"],
    ["L", "Capas"],
    ["/", "Buscar un ajuste"],
    ["esc", "Volver / cerrar"],
  ];
  return (
    <div className="v6-cmdk__scrim" data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="v6-aero v6-keys" role="dialog" aria-label="Atajos de teclado">
        <div className="v6-aero__bar">
          <button type="button" className="v6-aero__close" aria-label="Cerrar" onClick={onClose} />
          <span className="v6-aero__title">Atajos de teclado</span>
        </div>
        <div className="v6-keys__list">
          {rows.map(([k, l]) => (
            <div key={k + l} className="v6-keys__row"><span>{l}</span><kbd>{k}</kbd></div>
          ))}
        </div>
      </div>
    </div>
  );
}
