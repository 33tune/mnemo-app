"use client";
import { elementSearch } from "@/ui/SettingsSearch";
import React, { useState } from "react";
import type { SpaceCursor, SpaceFont, SpaceMusic } from "@/types";
import {
  InspectorShell, MenuSection, MenuRow, MenuNote, ColorRow, SliderRow, ActionButton, SwitchRow, Tabs, Icon, UploadField, Accordion, T,
  ExampleStrip,
} from "@/ui";
import { wellHex } from "@/ui/ColorPopover";
import { useEditorTheme } from "@/lib/useEditorTheme";
import { getLang, setLang, type Lang } from "@/lib/i18n/lang";
import { usePresenceSetting } from "@/components/presence/Presence";
import { useViewerId } from "@/lib/viewer";
import { EDITOR_THEMES, type EditorTheme } from "@/lib/editorTheme";
import { ASSET } from "@/lib/siteAsset";
import { createClient } from "@/lib/supabase/client";
import { isClaimableHandle } from "@/lib/handles";
import { TextInput } from "@/ui/TextInput";

/** "Ejemplos en lo vacío": wallpapers made for myLand (public/editor/wallpapers). */
const SAMPLE_WALLPAPERS = [
  { id: "aurora", label: "Aurora" }, { id: "noche", label: "Noche" }, { id: "atardecer", label: "Atardecer" },
  { id: "pastel", label: "Pastel" }, { id: "oscuro", label: "Oscuro" }, { id: "lima", label: "Lima" },
];

/** The room setting ops "Tu sala" writes — the SAME set_* ops the old
 * "Ajustes de MyLand" submenu of the "+" menu sent (CanvasBoard.enqueueOp). */
export type RoomOp =
  | { type: "set_bg"; value: string }
  | { type: "set_wallpaper"; value: string }
  | { type: "set_wallpaper_blur"; value: number }
  | { type: "set_wallpaper_brightness"; value: number }
  | { type: "set_wallpaper_vignette"; value: number }
  | { type: "set_space_music"; value: SpaceMusic | undefined }
  | { type: "set_space_font"; value: SpaceFont | undefined }
  | { type: "set_space_cursor"; value: SpaceCursor | undefined };

export const ROOM_DEFAULT_BG = "#0a0a0c";

const THEME_LABEL: Record<EditorTheme, string> = { light: "Claro", dark: "Oscuro", og: "OG", limeDark: "myLand oscuro", limeLight: "myLand claro" };

interface RoomInspectorProps {
  id?: string;
  bgColor: string;
  wallpaper: string;
  wallpaperBlur: number;
  wallpaperBrightness: number;
  wallpaperVignette: number;
  spaceMusic?: SpaceMusic;
  spaceFont?: SpaceFont;
  spaceCursor?: SpaceCursor;
  objectCount: number;
  enqueue: (op: RoomOp) => void;
  /** File pickers (the existing hidden inputs of CanvasBoard). */
  pickWallpaper: () => void;
  pickMusic: () => void;
  pickFont: () => void;
  pickCursor: () => void;
  /** Lienzo › Mostrar cuadrícula (editor-only, local preference). */
  grid: boolean;
  onGrid: (on: boolean) => void;
  /** Editor v3 Phase I: Lienzo › Ajustar a la cuadrícula (local preference). */
  snap: boolean;
  onSnap: (on: boolean) => void;
  /** Editor de celular: no Lienzo (grid / snap are about dragging) nor cursor. */
  phone?: boolean;
  // Shell
  onClose: () => void;
  returnFocusTo: () => HTMLElement | null;
  top: number;
  width: number;
  mode: "dock" | "sheet";
  height?: number;
  collapsed: boolean;
  onExpand: () => void;
}

/** Tema del editor (2026-10-14, five themes): a radiogroup of chips, each
 * with a swatch of the theme itself (its panel + its accent) — a segmented
 * control no longer fits. Arrows move AND select (APG radio). */
function ThemePicker({ theme, onChange }: { theme: EditorTheme; onChange: (t: EditorTheme) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const i = EDITOR_THEMES.indexOf(theme);
  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = EDITOR_THEMES.length;
    const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); e.stopPropagation();
    onChange(EDITOR_THEMES[next]);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Tema del editor" className="mn-themes" onKeyDown={onKeyDown}>
      {EDITOR_THEMES.map((t, k) => (
        <button key={t} ref={el => { refs.current[k] = el; }} type="button" role="radio" aria-checked={t === theme} tabIndex={t === theme ? 0 : -1}
          className="mn-theme" onMouseDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onChange(t); }}>
          <span className="mn-theme__sw" aria-hidden style={{ background: T.theme[t].panelSolid }}>
            <span className="mn-theme__dot" style={{ background: T.theme[t].accent }} />
          </span>
          {THEME_LABEL[t]}
        </button>
      ))}
    </div>
  );
}

// Editor v3 Phase D: "Tu sala" — the inspector with nothing selected, opened
// on demand from the rail. Liquid glass (design menu-schema.js "room"):
// Fondo · Ambiente · Lienzo · Apariencia del editor. IDENTICAL operations
// (every enqueue below is the one the old "Ajustes de MyLand" submenu sent).
export default function RoomInspector(p: RoomInspectorProps) {
  const [theme, setTheme] = useEditorTheme();
  const [lang, setLangState] = useState<Lang>(() => getLang());
  // DS accordion: every card starts closed; one open at a time.
  const [open, setOpen] = useState<string | null>(null);
  const { enqueue } = p;
  const customBg = !!p.wallpaper || p.bgColor !== ROOM_DEFAULT_BG || !!p.wallpaperBlur || p.wallpaperBrightness !== 100 || !!p.wallpaperVignette;
  const ambient = [p.spaceMusic?.url && "Música", p.spaceFont && "Fuente", p.spaceCursor?.url && "Cursor"].filter(Boolean) as string[];
  return (
    <InspectorShell
      id={p.id}
      search={elementSearch("room", "Tu sala")}
      title="Tu sala"
      icon="gear"
      path={`sala · nada seleccionado · ${p.objectCount} ${p.objectCount === 1 ? "objeto" : "objetos"}`}
      onClose={p.onClose}
      returnFocusTo={p.returnFocusTo}
      top={p.top}
      width={p.width}
      mode={p.mode}
      height={p.height}
      collapsed={p.collapsed}
      onExpand={p.onExpand}
    >
      <Accordion open={open} onOpenChange={setOpen}>
      <div className="mn-swap" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <MenuSection label="Fondo" icon="palette" swatch={p.bgColor} summary={p.wallpaper ? "Wallpaper" : wellHex(p.bgColor)}>
          {/* Block 1: picking a color never clears the wallpaper — the color is
              the base layer, the wallpaper paints over it. */}
          <ColorRow label="Color" value={p.bgColor} onChange={v => enqueue({ type: "set_bg", value: v })} />
          <UploadField kind="cover" value={p.wallpaper || null} label="Subir wallpaper" caption="Wallpaper" accept="image/*"
            onPick={() => p.pickWallpaper()} onRemove={() => enqueue({ type: "set_wallpaper", value: "" })} />
          {p.wallpaper ? <MenuNote>Se muestra encima del color</MenuNote> : (
            <ExampleStrip wide label="Fondos de ejemplo" onPick={id => enqueue({ type: "set_wallpaper", value: `${ASSET}/editor/wallpapers/${id}.jpg` })}
              examples={SAMPLE_WALLPAPERS.map(w => ({ id: w.id, label: w.label, image: `${ASSET}/editor/wallpapers/${w.id}-thumb.webp` }))} />
          )}
          <SliderRow label="Desenfoque" icon="blend" value={p.wallpaperBlur} min={0} max={40} step={1} unit="px" defaultValue={0} fmt={v => `${Math.round(v)} px`}
            onChange={v => enqueue({ type: "set_wallpaper_blur", value: v })} />
          <SliderRow label="Brillo" icon="sun" value={p.wallpaperBrightness} min={0} max={200} step={1} unit="%" defaultValue={100} fmt={v => `${Math.round(v)}%`}
            onChange={v => enqueue({ type: "set_wallpaper_brightness", value: v })} />
          <SliderRow label="Viñetado" icon="frame" value={p.wallpaperVignette} min={0} max={100} step={1} unit="" defaultValue={0}
            onChange={v => enqueue({ type: "set_wallpaper_vignette", value: v })} />
          {customBg && (
            <ActionButton variant="secondary" fullWidth onClick={() => {
              enqueue({ type: "set_wallpaper", value: "" });
              enqueue({ type: "set_bg", value: ROOM_DEFAULT_BG });
              enqueue({ type: "set_wallpaper_blur", value: 0 });
              enqueue({ type: "set_wallpaper_brightness", value: 100 });
              enqueue({ type: "set_wallpaper_vignette", value: 0 });
            }}><Icon name="reset" size={15} />Restablecer fondo</ActionButton>
          )}
        </MenuSection>

        <MenuSection label="Ambiente" icon="music" summary={ambient.length ? ambient.join(", ") : "Nada cargado"}>
          <UploadField kind="audio" value={p.spaceMusic?.url || null} name={p.spaceMusic?.name ?? undefined} label="Música de la sala" caption="MP3" accept=".mp3"
            onPick={() => p.pickMusic()} onRemove={() => enqueue({ type: "set_space_music", value: undefined })} />
          {/* The user's own font, written in itself (canvas content). */}
          <UploadField kind="font" value={p.spaceFont ? p.spaceFont.name : null} name={p.spaceFont?.name} label="Fuente global" caption="Fuente propia"
            accept=".woff2,.woff,.ttf,.otf" onPick={() => p.pickFont()} onRemove={() => enqueue({ type: "set_space_font", value: undefined })} />
          {!p.phone && <UploadField kind="cursor" value={p.spaceCursor?.url || null} name="cursor.png" label="Cursor" caption="Cursor PNG" accept="image/png"
            onPick={() => p.pickCursor()} onRemove={() => enqueue({ type: "set_space_cursor", value: undefined })} />}
        </MenuSection>

        {!p.phone && <MenuSection label="Lienzo" icon="frame" summary={[p.grid ? "Cuadrícula" : "Sin cuadrícula", p.snap && "ajuste"].filter(Boolean).join(" · ")}>
          <SwitchRow label="Mostrar cuadrícula" icon="frame" value={p.grid} onChange={v => p.onGrid(v)} hintId="mnemo-room-grid-note" />
          <MenuNote id="mnemo-room-grid-note">Solo se ve mientras editas; nunca en tu perfil.</MenuNote>
          {/* Editor v3 Phase I (review I-V/I-R): Mayús counts WHILE dragging —
              pressed before the click it still toggles the selection. */}
          <SwitchRow label="Ajustar a la cuadrícula" icon="move" value={p.snap} onChange={v => p.onSnap(v)} hintId="mnemo-room-snap-note" />
          <MenuNote id="mnemo-room-snap-note">Mientras arrastras, mantén Mayús para hacerlo libre. La tarjeta queda centrada.</MenuNote>
          {p.snap && !p.grid && <MenuNote tone="warn">La cuadrícula está oculta</MenuNote>}
        </MenuSection>}

        <MenuSection label="Apariencia del editor" icon="sun" summary={THEME_LABEL[theme]}>
          <ThemePicker theme={theme} onChange={setTheme} />
          <MenuNote>Cambia solo el editor: tu sala y tu perfil se ven igual.</MenuNote>
        </MenuSection>

        {/* Idioma (2026-11-27): the app's texts; never what people wrote. */}
        <MenuSection label="Idioma" icon="globe" summary={lang === "en" ? "English" : "Español"}>
          <Tabs label="Idioma" active={lang} onChange={id => { const v = id as Lang; setLangState(v); setLang(v); }}
            tabs={[{ id: "es", label: "Español" }, { id: "en", label: "English" }]} />
        </MenuSection>

        {/* Presencia (2026-11-28): "En vivo" / "Activo hace 3 h" in my room and Explorar › En vivo. */}
        <PresenceSection />

        {/* Tu @ (2026-11-30): change it once every 14 days (the database enforces it). */}
        <HandleSection />
      </div>
      </Accordion>
    </InspectorShell>
  );
}

function PresenceSection() {
  const viewer = useViewerId();
  const p = usePresenceSetting(viewer);
  if (!viewer) return null;
  return (
    <MenuSection label="Conexión" icon="eye" summary={p.shown ? "Visible" : "Oculta"}>
      <SwitchRow label="Mostrar cuándo estoy conectado" icon="eye" value={p.shown} onChange={v => p.set(v)} />
      <MenuNote>Muestra &quot;En vivo&quot; o &quot;Activo hace…&quot; en tu sala y te pone en Explorar › En vivo.</MenuNote>
    </MenuSection>
  );
}

function HandleSection() {
  const viewer = useViewerId();
  const [current, setCurrent] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  React.useEffect(() => {
    if (!viewer) return;
    const sb = createClient();
    sb.from("profiles").select("handle").eq("user_id", viewer).maybeSingle().then(({ data }) => setCurrent((data?.handle as string | undefined) ?? null));
    sb.rpc("my_handle_next_change").then(({ data }) => setNext((data as string | null) ?? null));
  }, [viewer]);
  if (!viewer || !current || current.startsWith("temp_")) return null;
  const waitUntil = next && Date.parse(next) > Date.now() ? new Date(next) : null;
  const change = async () => {
    const h = value.trim().toLowerCase().replace(/^@/, "");
    setMsg(null);
    if (h === current) return;
    if (!isClaimableHandle(h)) { setMsg("Usa de 3 a 20 letras, números, - o _."); return; }
    setBusy(true);
    const sb = createClient();
    const { data: free } = await sb.rpc("handle_available", { h });
    if (!free) { setBusy(false); setMsg("Ese nombre ya está ocupado."); return; }
    const { error } = await sb.from("profiles").update({ handle: h }).eq("user_id", viewer);
    setBusy(false);
    if (error) {
      setMsg(error.message.includes("handle_cooldown") ? "Solo puedes cambiarlo una vez cada 14 días."
        : error.message.includes("handle_taken") || error.code === "23505" ? "Ese nombre ya está ocupado." : "No se pudo cambiar. Prueba de nuevo.");
      return;
    }
    window.location.reload();
  };
  return (
    <MenuSection label="Tu @" icon="text" summary={`@${current}`}>
      {waitUntil ? (
        <MenuNote>Podrás cambiarlo de nuevo el {waitUntil.toLocaleDateString()}.</MenuNote>
      ) : (<>
        <TextInput label="Nuevo @" value={value} onChange={v => setValue(v.toLowerCase().replace(/[^a-z0-9_@-]/g, "").slice(0, 21))} placeholder={current} maxLength={21} />
        <ActionButton variant="primary" fullWidth disabled={busy || !value.trim()} onClick={change}>{busy ? "Cambiando…" : "Cambiar mi @"}</ActionButton>
        <MenuNote>Solo una vez cada 14 días. Tu @ viejo te sigue llevando a tu perfil durante 14 días y nadie más puede tomarlo.</MenuNote>
      </>)}
      {msg && <MenuNote tone="warn">{msg}</MenuNote>}
    </MenuSection>
  );
}
