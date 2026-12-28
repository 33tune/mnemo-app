"use client";
/**
 * /dev/insignias (solo dev y Preview): MAQUETA de las insignias y el link de visita, con la card, las ventanas y el Dock
 * reales. Nada se lee ni se guarda, y nada de esto está conectado a la app todavía.
 * ?v=todas (los niveles) · editor (compu; &tab=mine|style) · estudio (celular; &tab=mine|style|link, &h=alto) ·
 * vos (cómo se llega) · link (personalizar; &tab=msg|bg|sticker) · visita (&step=2, sirve en compu y celular) ·
 * ganada · store.
 */
import React, { useEffect, useMemo, useState } from "react";
import "./insignias.css";
import type { ProfileCardData } from "@/types";
import ProfileCard from "@/components/canvas/ProfileCard";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { DeskEditorTools, DeskScopeSwitch } from "@/components/os/studio/DeskEditorTools";
import { DeskStudioDock } from "@/components/os/studio/DeskStudioDock";
import { StudioTopBar } from "@/components/os/studio/StudioTopBar";
import { StudioDock } from "@/components/os/studio/StudioDock";
import { StudioWindow } from "@/components/os/studio/StudioWindow";
import { STUDIO_ICON, studioApps, type StudioApp, type StudioIcon } from "@/components/os/studio/studioLogic";
import { SHELL_ICON, type ShellIcon } from "@/components/os/shellLogic";
import { InspectorShell } from "@/ui";
import { MlSegmented } from "@/ui/os";

const noop = () => {};
/** Solo el interruptor de MyLand OS (MlSwitch siempre trae su texto al lado). */
const Switch = ({ checked, onChange, disabled, ...a }: { checked: boolean; onChange: () => void; disabled?: boolean; "aria-label": string }) => (
  <button type="button" role="switch" aria-checked={checked} disabled={disabled} className="ml-switch ins-sw" onClick={onChange} {...a}><span className="ml-switch__track" aria-hidden><span className="ml-switch__knob" /></span></button>
);

// ── Las insignias ──────────────────────────────────────────────────────────
type Fam = "inv" | "vis" | "fav";
const FAMS: { id: Fam; title: string; unit: string; have: number; did: (n: number) => string; levels: [number, string][] }[] = [
  { id: "inv", title: "Invitados", unit: "personas que se unieron con tu link", have: 12, did: n => `Trajiste a ${n} personas`, levels: [[1, "Hilo rojo"], [5, "Omamori"], [10, "Cinta maldita"], [20, "Farol"], [50, "Portal"], [100, "La máscara"]] },
  { id: "vis", title: "Vistas", unit: "vistas en tu perfil", have: 340, did: n => `${n} vistas en tu perfil`, levels: [[100, "El ojo"], [300, "Ojo rojo"], [500, "Espejo roto"], [1000, "La señal"]] },
  { id: "fav", title: "Favoritos", unit: "personas que te tienen en favoritos", have: 62, did: n => `${n} personas te tienen en favoritos`, levels: [[10, "Corazón"], [50, "Corazón cableado"], [100, "Estrella"], [1000, "Corona"]] },
];
const now = (f: (typeof FAMS)[number]) => {
  const i = f.levels.reduce((a, [n], k) => (f.have >= n ? k : a), -1);
  return { i, cur: f.levels[i], next: f.levels[i + 1] };
};
const src = (f: Fam, n: number, small?: boolean) => `/insignias/${f}-${n}${small ? "-s" : ""}.webp`;
const Img = ({ f, n, size, small }: { f: Fam; n: number; size: number; small?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={src(f, n, small)} alt="" width={size} height={size} draggable={false} style={{ display: "block", flex: "none", objectFit: "contain" }} />
);

/** El bloque de insignias de la card. En la app sería un bloque más del motor (cardSolver). */
function CardBadges({ on, size = 30, dir = "row", box = "glass", selected }: { on: Fam[]; size?: number; dir?: "row" | "column"; box?: "none" | "glass"; selected?: boolean }) {
  return (
    <div className="ins-block" data-box={box} data-sel={selected || undefined} style={{ flexDirection: dir }}>
      {on.map(id => { const f = FAMS.find(x => x.id === id)!; return <Img key={id} f={id} n={now(f).cur[0]} size={size} small={size < 40} />; })}
      {selected && <span className="ins-block__tag">Insignias</span>}
    </div>
  );
}

const CW = 300, CH = 420;
const CARD = (x: Partial<ProfileCardData> = {}) => ({
  id: "ins-card", x: 0, y: 0, w: CW, h: CH, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical",
  pfpAnchorX: 0.5, pfpAnchorY: 0.17, photo: "/dev-feed/av-cuervo.png", name: "luna", handle: "luna", status: "dibujo y escucho vinilos",
  photoX: 50, photoY: 34, textX: 50, textY: 72, pfpSizePx: 112, photoSize: "md", bgColor: "#241433", bgImage: "", borderRadius: 24, opacity: 1, isPublic: true,
  effects: { holo: { enabled: true, style: "rainbow", intensity: 0.35, idle: true } },
  contactLinks: [["instagram", "https://instagram.com/x"], ["spotify", "https://open.spotify.com/x"], ["discord", "https://discord.gg/x"]].map(([platform, url], i) => ({ id: `l${i}`, platform, url })),
  ...x,
}) as unknown as ProfileCardData;

function Card({ scale = 1, children, at, card }: { scale?: number; children?: React.ReactNode; at?: React.CSSProperties; card?: Partial<ProfileCardData> }) {
  const data = useMemo(() => CARD(card), [card]);
  return (
    <div style={{ width: CW * scale, height: CH * scale, position: "relative", flex: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: CW, height: CH, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <ProfileCard card={data} isSel={false} draggingId={null} parallaxTransform="none" onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
        <div style={{ position: "absolute", zIndex: 999, left: "50%", bottom: 40, transform: "translateX(-50%)", ...at }}>{children}</div>
      </div>
    </div>
  );
}

// ── Menú de insignias (el mismo adentro en la compu y en el celular) ─────────
const Lock = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>;
const G = ({ d, s = 16 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

function Mine({ on, set, open }: { on: Fam[]; set: (f: Fam[]) => void; open: Fam | null }) {
  const [exp, setExp] = useState<Fam | null>(open);
  return (
    <div className="ins-menu">
      <div className="ins-slots" aria-label="Las que se ven">
        {[0, 1, 2].map(i => {
          const id = on[i], f = FAMS.find(x => x.id === id);
          return <span key={i} className="ins-slot" data-empty={!f || undefined}>{f ? <Img f={f.id} n={now(f).cur[0]} size={44} /> : <G d="M12 6v12M6 12h12" s={18} />}</span>;
        })}
        <span className="ins-slots__txt"><b>{on.length} de 3 a la vista</b><small>Se ven en tu card y al lado de tu @</small></span>
      </div>
      {FAMS.map(f => {
        const { i, cur, next } = now(f), isOn = on.includes(f.id), full = on.length >= 3 && !isOn, wide = exp === f.id;
        return (
          <div key={f.id} className="ins-row" data-open={wide || undefined}>
            <div className="ins-row__top">
              <button type="button" className="ins-row__main" aria-expanded={wide} onClick={() => setExp(wide ? null : f.id)}>
                <Img f={f.id} n={cur[0]} size={48} />
                <span className="ins-row__txt">
                  <b>{cur[1]}</b>
                  <small>{f.did(f.have)}</small>
                </span>
              </button>
              <Switch checked={isOn} disabled={full} onChange={() => set(isOn ? on.filter(x => x !== f.id) : [...on, f.id])} aria-label={`Mostrar ${cur[1]}`} />
            </div>
            <div className="ins-prog"><i style={{ width: `${Math.round((f.have / next[0]) * 100)}%` }} /></div>
            <span className="ins-prog__txt"><span>Faltan {next[0] - f.have} para {next[1]}</span><span>{f.have} / {next[0]}</span></span>
            {wide && (
              <div className="ins-steps" data-n={f.levels.length}>
                {f.levels.map(([n, name], k) => (
                  <span key={n} className="ins-step" data-state={k < i ? "past" : k === i ? "now" : "locked"}>
                    <Img f={f.id} n={n} size={40} /><b>{n.toLocaleString("es", { useGrouping: "always" } as never)}</b><small>{name}</small>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div className="ins-row ins-row--soon">
        <span className="ins-row__lock"><Lock /></span>
        <span className="ins-row__txt"><b>Tu propia insignia</b><small>Sube tu imagen. Muy pronto en la Store</small></span>
      </div>
    </div>
  );
}

function Style({ box, setBox, dir, setDir, size, setSize }: { box: "none" | "glass"; setBox: (b: "none" | "glass") => void; dir: "row" | "column"; setDir: (d: "row" | "column") => void; size: number; setSize: (n: number) => void }) {
  return (
    <div className="ins-menu">
      <div className="ins-set"><span>Forma</span><MlSegmented aria-label="Forma" value={dir} onChange={setDir} options={[{ value: "row", label: "En fila" }, { value: "column", label: "En columna" }]} /></div>
      <div className="ins-set"><span>Caja</span><MlSegmented aria-label="Caja" value={box} onChange={setBox} options={[{ value: "glass", label: "Con caja" }, { value: "none", label: "Sueltas" }]} /></div>
      <label className="ins-set"><span>Tamaño<em>{size} px</em></span><input type="range" min={18} max={64} value={size} onChange={e => setSize(+e.target.value)} /></label>
      <div className="ins-set ins-set--row"><span>Mostrar en mi card</span><Switch checked onChange={noop} aria-label="Mostrar en mi card" /></div>
      <div className="ins-set ins-set--row"><span>Mostrar al lado de mi @</span><Switch checked onChange={noop} aria-label="Mostrar al lado de mi @" /></div>
      <p className="ins-tip"><G d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" /> Para moverlas, arrástralas en tu card. Lo demás se acomoda solo.</p>
    </div>
  );
}

function LinkTab() {
  const f = FAMS[0], { cur, next } = now(f);
  return (
    <div className="ins-menu">
      <LinkBar />
      <a className="ins-go" href="?v=link"><span className="ins-go__pic"><VisitScene w={390} h={844} scale={0.115} /></span><span className="ins-row__txt"><b>Personalizar mi link</b><small>Mensaje, fondo y sticker</small></span><G d="m9 6 6 6-6 6" /></a>
      <div className="ins-row">
        <div className="ins-row__top"><Img f="inv" n={cur[0]} size={48} /><span className="ins-row__txt"><b>12 personas se unieron</b><small>Faltan {next[0] - f.have} para {next[1]}</small></span></div>
        <div className="ins-prog"><i style={{ width: "60%" }} /></div>
        <div className="ins-people">{["av-mochi", "av-gato", "av-limon", "av-zorro", "av-tarde", "av-mate"].map(a => <i key={a} style={{ backgroundImage: `url(/dev-feed/${a}.png)` }} />)}<span>+6</span></div>
      </div>
    </div>
  );
}

function LinkBar() {
  return (
    <div className="ins-link">
      <span className="ins-link__url">myland.lol/visita/<b>luna</b></span>
      <button type="button" className="ml-btn ml-btn--primary ml-btn--sm">Copiar</button>
      <span className="ins-link__code">Tu código: <b>luna</b><small>Sirve si alguien se registra sin abrir tu link</small></span>
    </div>
  );
}

// ── El Dock con la app nueva ──────────────────────────────────────────────
const BADGE_APP = { id: "badges", label: "Insignias", icon: "badge", title: "Insignias", tabs: [{ id: "mine", label: "Insignias" }, { id: "style", label: "Estilo" }, { id: "link", label: "Link de visita" }] } as unknown as StudioApp;
(STUDIO_ICON as Record<string, string>).badge = "M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.5l.9 1.7 1.9.3-1.4 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z";
const APPS = (() => { const a = [...studioApps("card", true)]; a.splice(a.findIndex(x => x.id === "stickers") + 1, 0, BADGE_APP); return a; })();

const ROOM = "linear-gradient(180deg, rgba(14,8,26,.25), rgba(14,8,26,.6)), url(/dev-feed/tarde.png) center/cover";

function Editor({ tab: t0 }: { tab: string }) {
  const [tab, setTab] = useState(t0), [on, setOn] = useState<Fam[]>(["inv", "vis", "fav"]);
  const [box, setBox] = useState<"none" | "glass">("glass"), [dir, setDir] = useState<"row" | "column">("row"), [size, setSize] = useState(30);
  const [vw, setVw] = useState(1440);
  useEffect(() => { setVw(window.innerWidth); document.documentElement.setAttribute("data-desk-studio", ""); return () => document.documentElement.removeAttribute("data-desk-studio"); }, []);
  const menus: MenuDef[] = [{ label: "myLand", logo: true, items: [] }, ...["Archivo", "Editar", "Ver", "Agregar", "Ventana", "Ayuda"].map(label => ({ label, items: [] }))];
  const mid = (vw - 360) / 2;
  return (
    <div style={{ position: "fixed", inset: 0, background: ROOM, imageRendering: "auto" }}>
      <MenuBar menus={menus} label="Barra de menú" right={<DeskEditorTools scope="card" onScope={noop} canUndo canRedo={false} onUndo={noop} onRedo={noop} undoKeys="⌘Z" redoKeys="⇧⌘Z" publishState="pending" onPublish={noop} previewHref="#" onShare={noop} hideScope />} />
      <DeskScopeSwitch scope="card" onScope={noop} left={mid} top={MENU_BAR_H + 12} />
      <div style={{ position: "absolute", left: mid, top: 120, transform: "translateX(-50%)" }}>
        <Card scale={1.25}><CardBadges on={on} size={size} dir={dir} box={box} selected /></Card>
      </div>
      <InspectorShell title="Insignias" icon="sparkles" onClose={noop} returnFocusTo={() => null} top={MENU_BAR_H + 10} width={344} mode="dock" collapsed={false} onExpand={noop}
        headerExtra={<div className="ml-dtabs" role="tablist">{BADGE_APP.tabs.map(x => <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className="ml-dtabs__tab" onClick={() => setTab(x.id)}>{x.label}</button>)}</div>}>
        <div className="ins-in-desk">{tab === "style" ? <Style {...{ box, setBox, dir, setDir, size, setSize }} /> : tab === "link" ? <LinkTab /> : <Mine on={on} set={setOn} open="inv" />}</div>
      </InspectorShell>
      <DeskStudioDock apps={APPS} open={{ badges: true } as never} onApp={noop} keyOf={() => undefined} addOpen={false} onAdd={noop} left={mid} onHome={noop} />
    </div>
  );
}

function Studio({ tab: t0, h, dock }: { tab: string; h: number; dock: boolean }) {
  const [tab, setTab] = useState(t0), [on, setOn] = useState<Fam[]>(["inv", "vis", "fav"]);
  const [box, setBox] = useState<"none" | "glass">("glass"), [dir, setDir] = useState<"row" | "column">(t0 === "style" ? "column" : "row"), [size, setSize] = useState(30);
  const scale = dock ? 1.06 : h > 480 ? 0.455 : 0.78;
  return (
    <div style={{ position: "fixed", inset: 0, background: ROOM }}>
      <StudioTopBar scope="card" onScope={noop} canUndo canRedo={false} onUndo={noop} onRedo={noop} publishState="pending" onPublish={noop} onPreview={noop} onBack={noop} />
      <div style={{ position: "absolute", left: "50%", top: 76, transform: "translateX(-50%)" }}>
        <Card scale={scale} at={dir === "column" ? { left: 26, top: 34, bottom: "auto", transform: "none" } : undefined}><CardBadges on={on} size={size} dir={dir} box={box} selected={!dock} /></Card>
      </div>
      {dock ? <StudioDock apps={APPS} open={null} onApp={noop} /> : (
        <StudioWindow title="Insignias" icon={"badge" as StudioIcon} tabs={BADGE_APP.tabs} tab={tab} onTab={setTab} height={h} tall={h > 480} onTall={noop} fine={null} onFine={noop} onClose={noop}>
          {tab === "style" ? <Style {...{ box, setBox, dir, setDir, size, setSize }} /> : tab === "link" ? <LinkTab /> : <Mine on={on} set={setOn} open={null} />}
        </StudioWindow>
      )}
    </div>
  );
}

// ── Cómo se llega: Vos ─────────────────────────────────────────────────────
function Row({ icon, label, value, hot }: { icon: ShellIcon | "gift" | "badge"; label: string; value?: string; hot?: boolean }) {
  const d = icon === "gift" ? "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" : icon === "badge" ? (STUDIO_ICON as Record<string, string>).badge : SHELL_ICON[icon];
  return (
    <button type="button" className="ml-vos__row" data-hot={hot || undefined}>
      <span className="ml-vos__icon" data-tile={icon} style={icon === "gift" ? { background: "linear-gradient(180deg,#FF8A8A,#D9201F)" } : icon === "badge" ? { background: "linear-gradient(180deg,#FFE7A0,#E8963A)" } : undefined}><G d={d} /></span>
      <span className="ml-vos__label">{label}</span>{value && <span className="ml-vos__value">{value}</span>}
      <svg className="ml-vos__chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
    </button>
  );
}
function Vos() {
  const Group = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="ml-vos__group"><span className="ml-vos__gtitle">{t}</span><div className="ml-vos__card">{children}</div></div>;
  return (
    <section className="ml ml-vos" data-mode="screen">
      <header className="ml-vos__head"><span /><h2 className="ml-vos__title">Vos</h2><span /></header>
      <div className="ml-vos__scroll">
        <div className="ml-vos__me">
          <span className="ml-vos__avatar" style={{ backgroundImage: "url(/dev-feed/av-cuervo.png)" }} />
          <span className="ml-vos__metext"><span className="ml-vos__name" style={{ display: "flex", alignItems: "center", gap: 6 }}>@luna <NameBadges size={20} /></span><span className="ml-vos__sub">myland.lol/luna</span></span>
        </div>
        <div className="ml-vos__quick"><button className="ml-btn ml-btn--secondary ml-btn--sm">Copiar link</button><button className="ml-btn ml-btn--secondary ml-btn--sm">Ver perfil</button><button className="ml-btn ml-btn--secondary ml-btn--sm">Compartir</button></div>
        <Group t="INVITAR"><Row icon="gift" label="Mi link de visita" value="12 personas" hot /><Row icon="badge" label="Mis insignias" value="3" hot /></Group>
        <Group t="ACTIVIDAD"><Row icon="bell" label="Avisos" /><Row icon="wall" label="Escribir en mi muro" /></Group>
        <Group t="STORE"><Row icon="star" label="Store" value="Gratis" /></Group>
        <Group t="AJUSTES"><Row icon="sun" label="Apariencia" value="Oscuro" /><Row icon="globe" label="Idioma" value="Español" /><Row icon="user" label="Cuenta" /></Group>
      </div>
    </section>
  );
}
const NameBadges = ({ size = 18 }: { size?: number }) => <span style={{ display: "inline-flex", gap: 3 }}>{FAMS.map(f => <Img key={f.id} f={f.id} n={now(f).cur[0]} size={size} small />)}</span>;

// ── La página de visita ────────────────────────────────────────────────────
type Look = { msg: string; bg: string; sticker: string | null };
const BGS: [string, string, boolean][] = [
  ["Mi sala", "url(/dev-feed/tarde.png)", false], ["Noche", "linear-gradient(160deg,#1b1030,#0a0a12)", false], ["Rojo", "linear-gradient(160deg,#5a0f1c,#170509)", false], ["Bosque", "linear-gradient(160deg,#12372a,#06110d)", false],
  ["Recital", "url(/dev-feed/recital.png)", true], ["Estrellas", "url(/temas/bg_noche.webp)", true], ["Terciopelo", "url(/temas/bg_velvet.webp)", true], ["Discos", "url(/temas/bg_cd.webp)", true],
];
const PETS = ["fox-point", "fox-music", "fox-boba", "fox-peek", "fox-sleep", "fox-dizzy"];
const LOOK: Look = { msg: "Estoy armando mi rincón de internet. Falta el tuyo", bg: BGS[0][1], sticker: "fox-point" };

/** La página de verdad, dibujada a su tamaño y achicada: es la vista previa del menú. */
function VisitScene({ look = LOOK, w, h, scale = 1, step = 1 }: { look?: Look; w: number; h: number; scale?: number; step?: number }) {
  const wide = w >= 800;
  return (
    <div style={{ width: w * scale, height: h * scale, overflow: "hidden", position: "relative" }}>
      <div className="vis" data-wide={wide || undefined} style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <div className="vis__bg" style={{ backgroundImage: look.bg }} />
        <div className="vis__logo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo.webp" alt="" width={26} height={26} />myLand</div>
        <div className="vis__in">
          {(step === 1 || wide) && (
            <div className="vis__card">
              <Card scale={wide ? 1.2 : 0.8}><CardBadges on={["inv", "vis", "fav"]} size={30} /></Card>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {look.sticker && <img className="vis__pet" src={`/mascot/${look.sticker}.webp`} alt="" />}
            </div>
          )}
          <div className="vis__panel">
            <h1><b>@luna</b> te invitó a su myLand</h1>
            {look.msg && <p className="vis__msg">{look.msg}</p>}
            {step === 1 ? (
              <>
                <label className="vis__field"><span>myland.lol/</span><input defaultValue="" placeholder="tu-nombre" /></label>
                <button type="button" className="vis__go">Crear el mío</button>
                <p className="vis__alt">Es gratis. ¿Ya tienes cuenta? <u>Entrar</u></p>
              </>
            ) : (
              <>
                <label className="vis__field" data-ok=""><span>myland.lol/</span><input defaultValue="mili" /><em>Libre</em></label>
                <label className="vis__field"><input placeholder="tu@email.com" /></label>
                <label className="vis__field"><input type="password" placeholder="Contraseña (8 o más)" /></label>
                <button type="button" className="vis__go">Crear mi myLand</button>
                <button type="button" className="vis__google"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>Continuar con Google</button>
                <p className="vis__by"><i style={{ backgroundImage: "url(/dev-feed/av-cuervo.png)" }} /><span>Te invitó <b>@luna</b>. Al entrar, se agregan a favoritos.</span></p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LinkEditor({ tab: t0 }: { tab: string }) {
  const [tab, setTab] = useState(t0), [look, setLook] = useState<Look>(LOOK);
  const [desk, setDesk] = useState(false);
  useEffect(() => { setDesk(window.innerWidth >= 900); }, []);
  const tabs = [["msg", "Mensaje"], ["bg", "Fondo"], ["sticker", "Sticker"]] as const;
  return (
    <div className="ml lnk" data-desk={desk || undefined}>
      <header className="lnk__head"><button type="button" aria-label="Volver" className="lnk__back"><G d="m15 18-6-6 6-6" s={20} /></button><h1>Mi link de visita</h1><button type="button" className="ml-btn ml-btn--primary ml-btn--sm">Guardar</button></header>
      <div className="lnk__prev"><div className="lnk__frame"><VisitScene look={look} w={390} h={760} scale={desk ? 0.78 : 0.49} /></div></div>
      <div className="lnk__box">
        <div className="ml-swin__tabs" role="tablist">{tabs.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="ml-swin__tab" onClick={() => setTab(id)}>{l}</button>)}</div>
        <div className="lnk__body">
          {tab === "msg" ? (
            <><textarea className="lnk__msg" maxLength={80} value={look.msg} onChange={e => setLook({ ...look, msg: e.target.value })} aria-label="Mensaje" />
              <span className="lnk__count">{look.msg.length} / 80</span></>
          ) : tab === "bg" ? (
            <div className="lnk__grid">{BGS.map(([n, bg, pro]) => <button key={n} type="button" aria-pressed={look.bg === bg} onClick={() => setLook({ ...look, bg })}><i style={{ background: `${bg} center/cover` }}>{pro && <em>Pro</em>}</i><span>{n}</span></button>)}</div>
          ) : (
            <div className="lnk__grid lnk__grid--pet"><button type="button" aria-pressed={!look.sticker} onClick={() => setLook({ ...look, sticker: null })}><i><G d="M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" s={22} /></i></button>
              {PETS.map(p => <button key={p} type="button" aria-pressed={look.sticker === p} onClick={() => setLook({ ...look, sticker: p })}><i style={{ background: `url(/mascot/${p}.webp) center/80% no-repeat, var(--ml-panel-2)` }} /></button>)}
              <button type="button"><i><G d="M12 5v14M5 12h14" s={22} /></i></button></div>
          )}
        </div>
        <LinkBar />
      </div>
    </div>
  );
}

// ── Los niveles, la insignia ganada y la Store ───────────────────────────────
function All() {
  return (
    <div className="ml all">
      {FAMS.map(f => (
        <section key={f.id}><h2>{f.title}<small>{f.unit}</small></h2>
          <div className="all__row">{f.levels.map(([n, name], k) => (
            <React.Fragment key={n}>{k > 0 && <span className="all__arr"><G d="m9 6 6 6-6 6" s={18} /></span>}
              <div className="all__b"><Img f={f.id} n={n} size={104} /><b>{n.toLocaleString("es", { useGrouping: "always" } as never)}</b><span>{name}</span></div></React.Fragment>
          ))}</div>
        </section>
      ))}
    </div>
  );
}
function Won() {
  return (
    <div className="ml won" style={{ background: ROOM }}>
      <div className="won__box">
        <span className="won__from"><Img f="inv" n={5} size={46} /><G d="M5 12h14M13 6l6 6-6 6" s={20} /></span>
        <Img f="inv" n={10} size={168} />
        <h1>Tu Omamori se transformó en Cinta maldita</h1>
        <p>@mili creó su myLand con tu link. Ya son 10 personas.</p>
        <button type="button" className="ml-btn ml-btn--primary">Ver mis insignias</button>
        <button type="button" className="ml-btn ml-btn--secondary">Copiar mi link de visita</button>
      </div>
    </div>
  );
}
function Notices() {
  const N = ({ av, children, t, b }: { av: string; children: React.ReactNode; t: string; b?: [Fam, number] }) => (
    <div className="ntc"><i style={{ backgroundImage: `url(/dev-feed/${av}.png)` }} /><span><span>{children}</span><small>{t}</small></span>{b && <Img f={b[0]} n={b[1]} size={40} />}</div>
  );
  return (
    <section className="ml ml-vos" data-mode="screen"><header className="ml-vos__head"><span /><h2 className="ml-vos__title">Avisos</h2><span /></header>
      <div className="ml-vos__scroll">
        <N av="av-mochi" t="Hace 2 min" b={["inv", 10]}><b>@mili</b> creó su myLand con tu link. Ganaste <b>Cinta maldita</b></N>
        <N av="av-gato" t="Hace 1 h"><b>@lauti</b> se registró con tu link. Suma cuando verifique su correo</N>
        <N av="av-zorro" t="Ayer" b={["vis", 300]}>Tu perfil llegó a 300 vistas. Tu insignia ahora es <b>Ojo rojo</b></N>
        <N av="av-limon" t="Ayer"><b>@pato.ok</b> te agregó a favoritos</N>
        <N av="av-tarde" t="Hace 2 días" b={["fav", 50]}>50 personas te tienen en favoritos. Tu insignia ahora es <b>Corazón cableado</b></N>
      </div>
    </section>
  );
}
function Store() {
  return (
    <div className="ml sto"><header className="ml-vos__head"><span /><h2 className="ml-vos__title">Store</h2><span /></header>
      <div className="sto__in">
        <div className="sto__c"><div className="sto__pic"><span className="sto__own">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/mascot/fox-peek.webp" alt="" /></span><NameBadges size={34} /></div><b>Tu propia insignia</b><p>Sube tu imagen y úsala en tu card y al lado de tu @. La revisamos antes de publicarla.</p><button className="ml-btn ml-btn--secondary" disabled>Muy pronto</button></div>
        <div className="sto__c"><div className="sto__pic sto__pic--names"><b className="nm nm--1">@luna</b><b className="nm nm--2">@luna</b><b className="nm nm--3">@luna</b></div><b>Tu nombre en el Feed</b><p>Letra, colores y efectos para que tu @ se note en cada post.</p><button className="ml-btn ml-btn--secondary" disabled>Muy pronto</button></div>
        <div className="sto__c sto__c--plans"><b>Premium y Pro</b><p>Los planes de siempre siguen aquí.</p><button className="ml-btn ml-btn--primary">Ver planes</button></div>
      </div>
    </div>
  );
}
/** El mismo bloque en distintos lugares de la card. */
function Spots() {
  const at = [
    [{ bottom: 34 } as React.CSSProperties, "row", 30, "glass"], [{ left: "auto", right: 18, top: 18, bottom: "auto", transform: "none" }, "column", 28, "none"],
    [{ left: 18, top: 18, bottom: "auto", transform: "none" }, "row", 24, "glass"], [{ bottom: 26 }, "row", 54, "none"],
  ] as const;
  return <div className="spots" style={{ background: ROOM }}>{at.map(([p, d, s, b], i) => <Card key={i} at={p}><CardBadges on={["inv", "vis", "fav"]} dir={d} size={s} box={b} /></Card>)}</div>;
}

export default function InsigniasMock() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); setVp({ w: window.innerWidth, h: window.innerHeight }); }, []);
  if (!q) return null;
  const v = q.get("v") ?? "todas", tab = q.get("tab");
  if (v === "editor") return <Editor tab={tab ?? "mine"} />;
  if (v === "estudio") return <Studio tab={tab ?? "mine"} h={Number(q.get("h")) || 470} dock={!!q.get("dock")} />;
  if (v === "vos") return <Vos />;
  if (v === "avisos") return <Notices />;
  if (v === "link") return <LinkEditor tab={tab ?? "msg"} />;
  if (v === "visita") return <VisitScene w={vp.w} h={vp.h} step={Number(q.get("step")) || 1} />;
  if (v === "ganada") return <Won />;
  if (v === "store") return <Store />;
  if (v === "lugares") return <Spots />;
  return <All />;
}
