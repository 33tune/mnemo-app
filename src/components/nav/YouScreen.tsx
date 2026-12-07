"use client";
/**
 * myLand v6 (2026-12-07, handoff 7d): «Tú» — replaces the editor's «Más» menu. Like iOS 6 settings:
 * your card on top (Ver card), the Pro banner, MI ESPACIO (Mi muro, Avisos, Fragmentos, Favoritos),
 * PREFERENCIAS (Tema, Idioma, Quién escribe en mi muro), Ayuda and Cerrar sesión.
 * Moved here from «Más»: tema, idioma, salir; «Ver mi perfil» = Ver card; «Compartir» = the bar's button.
 */
import React, { useEffect, useState } from "react";
import { NavBar, BarButton, BackButton, Group, Cell, GEL, Segmented, Sheet, Empty } from "@/components/v6/ui";
import { V6Icon } from "@/components/v6/icons";
import { useThemePref, type ThemePref } from "@/lib/gfTheme";
import { getLang, setLang, type Lang } from "@/lib/i18n/lang";
import { useMe, useWallSettings } from "@/hooks/useWall";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useVerified, requestVerify } from "@/lib/verify";
import type { ProInfo } from "@/lib/proCore";
import { formatViewCount } from "@/lib/profileCardLayout";
import { DOCK_H } from "./Dock";

const DISCORD = "https://discord.gg/jDknjJWbv";

export interface YouScreenProps {
  handle: string;
  views?: number;
  /** "En vivo · guardado" / "Guardando…". */
  saving?: boolean;
  unread: number;
  pro: ProInfo | null | undefined;
  onViewCard: () => void;
  onShare?: () => void;
  onWall: () => void;
  onNotices: () => void;
  onFragments: () => void;
  onPro: () => void;
  /** Widgets (only while app_flags.widgets_visible_all, or admins). */
  onWidgets?: () => void;
  onLogout: () => Promise<void>;
}

export default function YouScreen(p: YouScreenProps) {
  const me = useMe();
  const [pref, setPref] = useThemePref();
  const [lang, setLangState] = useState<Lang>("es");
  useEffect(() => { setLangState(getLang()); }, []);
  const wall = useWallSettings();
  const fav = useShortcuts(true);
  const verified = useVerified();
  const [sub, setSub] = useState<null | "favoritos">(null);
  const [sheet, setSheet] = useState<null | "idioma" | "muro" | "ayuda" | "salir">(null);
  const photo = me?.photo ?? null;
  const favCount = fav.list?.filter(s => !s.hidden).length;

  if (sub === "favoritos") return <FavoritesScreen onBack={() => setSub(null)} />;

  return (
    <div className="v6 v6-screen" data-mnemo-ui="" data-export-skip="" role="region" aria-label="Tú"
      style={{ bottom: 0, zIndex: 2147481000 }}>
      <NavBar safe title="Tú" right={p.onShare && <BarButton primary icon="share" onClick={p.onShare}>Compartir</BarButton>} />
      <div className="v6-scroll">
        <div className="v6-stack" style={{ paddingBottom: `calc(${DOCK_H + 40}px + env(safe-area-inset-bottom, 0px))` }}>
          {/* Your card */}
          <div className="v6-group v6-enter" style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14 }}>
            <span style={{ width: 58, height: 58, borderRadius: 15, overflow: "hidden", flex: "none", background: me?.bg ?? "#222", display: "grid", placeItems: "center",
              color: me?.nameColor ?? "#fff", font: "700 22px var(--v6-font)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo ? <img src={photo} alt="" width={58} height={58} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (p.handle || "?").slice(0, 1).toUpperCase()}
            </span>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              <span data-no-i18n="" style={{ font: "750 18px var(--v6-font)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{p.handle}</span>
              <span style={{ font: "500 13px var(--v6-font)", color: "var(--v6-ink3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                <span data-no-i18n="">myland.lol/{p.handle}</span>{p.views != null && <> · {formatViewCount(p.views)} {p.views === 1 ? "visita" : "visitas"}</>}
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, font: "600 12.5px var(--v6-font)", color: "var(--v6-green-ink)" }}>
                <span className="v6-gem" aria-hidden />{p.saving ? "Guardando…" : "En vivo · guardado"}
              </span>
            </div>
            <button type="button" className="v6-btn v6-gel2 v6-press" style={{ height: 34, borderRadius: 8 }} onClick={p.onViewCard}>Ver card</button>
          </div>

          {/* myLand Pro */}
          <button type="button" className="v6-gloss v6-press v6-enter" onClick={p.onPro}
            style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, border: "none", borderRadius: 14, color: "#fff", cursor: "pointer", textAlign: "left",
              background: "linear-gradient(135deg,#7A4DF0,#C23FA8)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 12px rgba(120,60,200,0.35)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pro/badge-pro.webp" alt="" width={36} height={36} />
            <span style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <span style={{ font: "750 15.5px var(--v6-font)" }}>{p.pro?.tier === "founder" ? "myLand Fundador" : "myLand Pro"}</span>
              <span style={{ font: "500 12.5px var(--v6-font)", opacity: 0.85 }}>{p.pro ? "Estudio Pro, Mis salas y más" : "Más imágenes, música, diseños y más"}</span>
            </span>
            <span style={{ height: 32, padding: "0 12px", borderRadius: 8, display: "flex", alignItems: "center", font: "700 13px var(--v6-font)", color: "#3A1A60", background: "#fff" }}>
              {p.pro ? "Abrir" : "Ver"}
            </span>
          </button>

          <Group label="Mi espacio">
            <Cell icon="wall" iconBg={GEL.blue} label="Mi muro" chevron onClick={p.onWall} />
            <Cell icon="bell" iconBg={GEL.pink} label="Avisos" badge={p.unread} chevron onClick={p.onNotices} />
            <Cell icon="fragments" iconBg={GEL.violet} label="Fragmentos" chevron onClick={p.onFragments} />
            <Cell icon="star" iconBg={GEL.yellow} label="Favoritos" value={favCount != null ? favCount : undefined} chevron onClick={() => setSub("favoritos")} />
            {p.onWidgets && <Cell icon="widgets" iconBg={GEL.teal} label="Widgets" chevron onClick={p.onWidgets} />}
            {verified.verified === false && <Cell icon="verified" iconBg={GEL.green} label="Verificar mi cuenta" chevron onClick={requestVerify} />}
          </Group>

          <Group label="Preferencias">
            <Cell icon="moon" iconBg={GEL.gray} label="Tema" right={
              <Segmented size="sm" label="Tema" value={pref} onChange={(v: ThemePref) => setPref(v)}
                items={[{ id: "light", label: "Claro" }, { id: "dark", label: "Oscuro" }, { id: "auto", label: "Auto" }]} />
            } />
            <Cell icon="globe" iconBg={GEL.green} label="Idioma" value={<span data-no-i18n="">{lang === "en" ? "English" : "Español"}</span>} chevron onClick={() => setSheet("idioma")} />
            <Cell icon="shield" iconBg={GEL.blue} label="Quién escribe en mi muro" value={wall.off ? "Solo yo" : "Todos"} chevron onClick={() => setSheet("muro")} />
          </Group>

          <div className="v6-group">
            <Cell icon="help" iconBg={GEL.gray} label="Ayuda" chevron onClick={() => setSheet("ayuda")} />
            <Cell icon="logout" iconBg={GEL.red} label="Cerrar sesión" danger onClick={() => setSheet("salir")} />
          </div>
        </div>
      </div>

      <Sheet open={sheet === "idioma"} onClose={() => setSheet(null)} title="Idioma">
        {(["es", "en"] as Lang[]).map(l => (
          <button key={l} type="button" className="v6-sheet__row" data-no-i18n="" onClick={() => { setLangState(l); setLang(l); setSheet(null); }}>
            <span style={{ flex: 1 }}>{l === "en" ? "English" : "Español"}</span>
            {lang === l && <V6Icon name="check" size={18} style={{ color: "var(--v6-ring)" }} />}
          </button>
        ))}
      </Sheet>
      <Sheet open={sheet === "muro"} onClose={() => setSheet(null)} title="Quién escribe en mi muro">
        {([["all", "Todos"], ["me", "Solo yo"]] as const).map(([id, l]) => (
          <button key={id} type="button" className="v6-sheet__row" onClick={() => { wall.setOff(id === "me"); setSheet(null); }}>
            <span style={{ flex: 1 }}>{l}</span>
            {(id === "me") === wall.off && <V6Icon name="check" size={18} style={{ color: "var(--v6-ring)" }} />}
          </button>
        ))}
        <p style={{ margin: "2px 4px 0", font: "500 13px/1.4 var(--v6-font)", color: "var(--v6-ink3)" }}>Para escribir en un muro ajeno hay que tener la cuenta verificada.</p>
      </Sheet>
      <Sheet open={sheet === "ayuda"} onClose={() => setSheet(null)} title="Ayuda">
        <a className="v6-sheet__row" href={DISCORD} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
          <V6Icon name="chat" size={18} /><span style={{ flex: 1 }}>Comunidad en Discord</span><V6Icon name="chevron-right" size={16} />
        </a>
        <a className="v6-sheet__row" href="/terminos" style={{ textDecoration: "none" }}><span style={{ flex: 1 }}>Términos</span><V6Icon name="chevron-right" size={16} /></a>
        <a className="v6-sheet__row" href="/privacidad" style={{ textDecoration: "none" }}><span style={{ flex: 1 }}>Privacidad</span><V6Icon name="chevron-right" size={16} /></a>
        <a className="v6-sheet__row" href="/reembolsos" style={{ textDecoration: "none" }}><span style={{ flex: 1 }}>Reembolsos</span><V6Icon name="chevron-right" size={16} /></a>
      </Sheet>
      <Sheet open={sheet === "salir"} onClose={() => setSheet(null)} title="¿Cerrar sesión?">
        <button type="button" className="v6-btn v6-btn--xl v6-press" onClick={() => { setSheet(null); void p.onLogout(); }}
          style={{ border: "none", color: "#fff", background: "var(--v6-danger)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4), 0 0 0 .5px rgba(120,0,0,.8)" }}>Cerrar sesión</button>
        <button type="button" className="v6-btn v6-btn--xl v6-gel2 v6-press" style={{ height: 48 }} onClick={() => setSheet(null)}>Cancelar</button>
      </Sheet>
    </div>
  );
}

/** Tú › Favoritos: the people you gave a favorite (the social-list row: avatar 40, name, action). */
export function FavoritesScreen({ onBack }: { onBack: () => void }) {
  const fav = useShortcuts(true);
  const list = fav.list?.filter(s => !s.hidden) ?? null;
  return (
    <div className="v6 v6-screen" data-mnemo-ui="" data-export-skip="" role="region" aria-label="Favoritos" style={{ bottom: 0, zIndex: 2147481000 }}>
      <NavBar safe left={<BackButton label="Tú" onClick={onBack} />} title="Favoritos" />
      <div className="v6-scroll">
        <div className="v6-stack" style={{ paddingBottom: `calc(${DOCK_H + 40}px + env(safe-area-inset-bottom, 0px))` }}>
          {list === null && [0, 1, 2, 3].map(i => <div key={i} className="v6-skel" style={{ height: 56 }} />)}
          {list && list.length === 0 && (
            <Empty icon="star" bg={GEL.yellow} title="Todavía no tienes favoritos" text="Cuando una sala te guste, dale favorito y aparece acá." />
          )}
          {list && list.length > 0 && (
            <div className="v6-group">
              {list.map((s, i) => (
                <a key={s.userId} href={`/${s.handle}`} className="v6-cell v6-enter" style={{ minHeight: 60, animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                  <span style={{ width: 40, height: 40, borderRadius: 11, overflow: "hidden", flex: "none", display: "grid", placeItems: "center", background: s.bg, color: s.nameColor, font: "700 16px var(--v6-font)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {s.photo ? <img src={s.photo} alt="" width={40} height={40} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (s.name || s.handle).slice(0, 1).toUpperCase()}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }} data-no-i18n="">
                    <span style={{ font: "600 14px var(--v6-font)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{s.handle}</span>
                    {s.name && s.name !== s.handle && <span style={{ font: "500 12.5px var(--v6-font)", color: "var(--v6-ink3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</span>}
                  </span>
                  <span className="v6-btn v6-gel v6-press" style={{ height: 32 }}>Visitar</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
