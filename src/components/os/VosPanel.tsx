"use client";
/**
 * MyLand OS — Vos (Etapa 2): tu cuenta y la app (nunca contenido). Lista agrupada:
 * Actividad [Avisos, Escribir en mi muro] · Store · Ajustes [Apariencia, Idioma, Cuenta] ·
 * Ayuda [Guía, Novedades, Reportar un error, Términos y privacidad] · Salir (en rojo).
 * Un solo nivel adentro, con «‹ Vos» para volver. En el celular es una pantalla; en la compu, un panel al costado.
 */
import React, { useEffect, useRef, useState } from "react";
import { useBlocks } from "@/lib/blocks";
import { BlockedList } from "./BlockedList";
import { MlSegmented } from "@/ui/os";
import { useEscLayer } from "@/ui/os/osLayers";
import { useEditorTheme } from "@/lib/useEditorTheme";
import { EDITOR_THEMES, type EditorTheme } from "@/lib/editorTheme";
import { gfFromEditor, editorFromGf, type GfTheme } from "@/lib/gfTheme";
import { getLang, setLang, LANG_EVENT, type Lang } from "@/lib/i18n/lang";
import { ChangeEmail, ChangeHandle, useEmailChange } from "./AccountForms";
import { SHELL_ICON, badgeText, type ShellIcon } from "./shellLogic";

export const THEME_LABEL: Record<EditorTheme, string> = { dark: "Oscuro", light: "Claro", og: "OG", limeDark: "Lima oscuro", limeLight: "Lima claro" };

export type VosPage = "look" | "lang" | "account" | "handle" | "email" | "blocked" | "news" | "legal";

export type VosPanelProps = {
  mode: "screen" | "dock";
  handle: string;
  name?: string;
  avatarUrl?: string | null;
  unread: number;
  /** «Gratis» / «Pro» / «Fundador #0001». */
  proLabel: string;
  onNotices: () => void;
  onCompose: () => void;
  /** Estudio Pro: solo a quien es Pro. La Store, a todos. */
  onPro?: () => void;
  onStore: () => void;
  onGuide: () => void;
  onNews: (which: "discord") => void;
  onBug: () => void;
  onLogout: () => void;
  onCopyLink: () => void;
  onShare?: () => void;
  /** Insignias e Invitar (2026-12-28). */
  onBadges?: () => void;
  onInvite?: () => void;
  invited?: number;
  /** Compu: cerrar el panel. */
  onClose?: () => void;
  /** Celular: lo que ocupa el Dock abajo. */
  bottom?: number;
  top?: number;
  /** Abrir directo en una subpágina (p. ej. Novedades desde la barra de menú). */
  initialPage?: VosPage;
};

function Row({ icon, label, value, badge, run, href, danger, chev = true }: {
  icon: ShellIcon; label: string; value?: string; badge?: number; run?: () => void; href?: string; danger?: boolean; chev?: boolean;
}) {
  const inner = (
    <>
      <span className="ml-vos__icon" data-tile={icon} aria-hidden>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d={SHELL_ICON[icon]} /></svg>
      </span>
      <span className="ml-vos__label">{label}</span>
      {!!badge && <span className="ml-badge" aria-label={`${badge} nuevos`}>{badgeText(badge)}</span>}
      {value && <span className="ml-vos__value">{value}</span>}
      {chev && <svg className="ml-vos__chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>}
    </>
  );
  return href
    ? <a className="ml-vos__row" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{inner}</a>
    : <button type="button" className="ml-vos__row" data-danger={danger ? "" : undefined} onClick={run}>{inner}</button>;
};
function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
  <div className="ml-vos__group" role="group" aria-label={title}>
    {title && <span className="ml-vos__gtitle">{title}</span>}
    <div className="ml-vos__card">{children}</div>
  </div>
);
}

export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setL] = useState<Lang>("es");
  useEffect(() => {
    setL(getLang());
    const on = (e: Event) => setL((e as CustomEvent<Lang>).detail ?? getLang());
    window.addEventListener(LANG_EVENT, on);
    return () => window.removeEventListener(LANG_EVENT, on);
  }, []);
  return [lang, (l: Lang) => { setL(l); setLang(l); }];
}

export function VosPanel(p: VosPanelProps) {
  const [page, setPage] = useState<VosPage | null>(p.initialPage ?? null);
  const [theme, setTheme] = useEditorTheme();
  const [lang, pickLang] = useLang();
  const blocked = useBlocks();
  const emailInfo = useEmailChange(page === "account" || page === "email");
  // Cambiar mi @ / mi correo viven adentro de Cuenta: volver lleva ahí.
  const back = () => setPage(p2 => (p2 === "handle" || p2 === "email" || p2 === "blocked" ? "account" : null));
  const rootRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Esc: primero vuelve de la subpágina; en la compu, después cierra el panel.
  useEscLayer(page !== null || !!p.onClose, () => {
    if (page !== null) { back(); return true; }
    if (p.onClose) { p.onClose(); return true; }
    return false;
  });
  useEffect(() => { titleRef.current?.focus({ preventScroll: true }); }, [page]);
  const handle = p.handle.replace(/^@/, "");
  const gf = gfFromEditor(theme);

  const pageTitle: Record<VosPage, string> = { look: "Apariencia", lang: "Idioma", account: "Cuenta", handle: "Tu @", email: "Tu correo", blocked: "Personas bloqueadas", news: "Novedades", legal: "Términos y privacidad" };
  const body = page === null ? (
    <>
      <a className="ml-vos__me" href={`/${handle}`} target="_blank" rel="noopener noreferrer">
        <span className="ml-vos__avatar" style={p.avatarUrl ? { backgroundImage: `url("${p.avatarUrl}")` } : undefined} aria-hidden />
        <span className="ml-vos__metext">
          <span className="ml-vos__name">{p.name || `@${handle}`}</span>
          <span className="ml-vos__sub" data-no-i18n="">@{handle} · myland.lol/{handle}</span>
        </span>
      </a>
      <div className="ml-vos__quick">
        <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={p.onCopyLink}>Copiar link</button>
        <a className="ml-btn ml-btn--secondary ml-btn--sm" href={`/${handle}`} target="_blank" rel="noopener noreferrer">Ver perfil</a>
        {p.onShare && <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={p.onShare}>Compartir</button>}
      </div>
      <Group title="ACTIVIDAD">
        <Row icon="bell" label="Avisos" badge={p.unread} run={p.onNotices} />
        <Row icon="wall" label="Escribir en mi muro" run={p.onCompose} />
      </Group>
      {p.onBadges && p.onInvite && <Group title="INSIGNIAS">
        <Row icon="badge" label="Mis insignias" run={p.onBadges} />
        <Row icon="invite" label="Invitar" value={p.invited ? String(p.invited) : undefined} run={p.onInvite} />
      </Group>}
      <Group title="TU PLAN">
        <Row icon="store" label="Store" value={p.proLabel} run={p.onStore} />
        {p.onPro && <Row icon="star" label="Estudio Pro" run={p.onPro} />}
      </Group>
      <Group title="AJUSTES">
        <Row icon="sun" label="Apariencia" value={gf === "dark" ? "Oscuro" : "Claro"} run={() => setPage("look")} />
        <Row icon="globe" label="Idioma" value={lang === "en" ? "English" : "Español"} run={() => setPage("lang")} />
        <Row icon="user" label="Cuenta" run={() => setPage("account")} />
      </Group>
      <Group title="AYUDA">
        <Row icon="guide" label="Guía" run={p.onGuide} />
        <Row icon="news" label="Novedades" run={() => setPage("news")} />
        <Row icon="bug" label="Reportar un error" run={p.onBug} />
        <Row icon="legal" label="Términos y privacidad" run={() => setPage("legal")} />
      </Group>
      <Group>
        <Row icon="out" label="Salir" danger chev={false} run={p.onLogout} />
      </Group>
    </>
  ) : page === "look" ? (
    <>
      <Group title="MODO">
        <div className="ml-vos__pad">
          <MlSegmented<GfTheme> aria-label="Modo" value={gf} onChange={v => setTheme(editorFromGf(v))}
            options={[{ value: "dark", label: "Oscuro" }, { value: "light", label: "Claro" }]} />
        </div>
      </Group>
      <Group title="TEMA DEL EDITOR">
        <div role="radiogroup" aria-label="Tema del editor">
          {EDITOR_THEMES.map(t => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} className="ml-vos__row" onClick={() => setTheme(t)}>
              <span className="ml-vos__swatch" data-theme-swatch={t} aria-hidden />
              <span className="ml-vos__label">{THEME_LABEL[t]}</span>
              <span className="ml-vos__tick" aria-hidden>{theme === t ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      </Group>
      <p className="ml-vos__note">El modo se aplica a toda la app: editor, Feed, Explorar y Salas.</p>
    </>
  ) : page === "lang" ? (
    <Group title="IDIOMA DE LA APP">
      <div className="ml-vos__pad">
        <MlSegmented<Lang> aria-label="Idioma" value={lang} onChange={pickLang}
          options={[{ value: "es", label: <span data-no-i18n="">Español</span> }, { value: "en", label: <span data-no-i18n="">English</span> }]} />
      </div>
    </Group>
  ) : page === "account" ? (
    <>
      <Group title="TU CUENTA">
        <Row icon="eye" label="Ver mi perfil público" href={`/${handle}`} />
        <Row icon="copy" label="Copiar mi link" run={p.onCopyLink} chev={false} />
        {p.onShare && <Row icon="share" label="Compartir como historia" run={p.onShare} />}
        <Row icon="user" label="Cambiar mi @" value={`@${handle}`} run={() => setPage("handle")} />
        {emailInfo.on && <Row icon="mail" label="Cambiar mi correo" run={() => setPage("email")} />}
        <Row icon="mail" label="Cambiar contraseña" href="/reset-password" />
        <Row icon="user" label="Personas bloqueadas" value={blocked.size ? String(blocked.size) : undefined} run={() => setPage("blocked")} />
      </Group>
      <Group>
        <Row icon="out" label="Salir" danger chev={false} run={p.onLogout} />
      </Group>
    </>
  ) : page === "handle" ? <ChangeHandle /> : page === "email" ? <ChangeEmail info={emailInfo} /> : page === "blocked" ? <BlockedList /> : page === "news" ? (
    <Group title="ANUNCIOS">
      <Row icon="social" label="Comunidad en Discord" run={() => p.onNews("discord")} />
    </Group>
  ) : (
    <Group title="LEGALES">
      <Row icon="legal" label="Términos y condiciones" href="/terminos" />
      <Row icon="legal" label="Privacidad" href="/privacidad" />
      <Row icon="legal" label="Reembolsos" href="/reembolsos" />
    </Group>
  );

  const dock = p.mode === "dock";
  return (
    <section ref={rootRef} data-mnemo-ui="" data-export-skip="" aria-label="Vos" className="ml ml-vos" data-mode={p.mode}
      style={dock ? { top: p.top ?? 14, bottom: p.bottom ?? 14 } : { bottom: p.bottom ?? 0 }}
      onKeyDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}>
      <header className="ml-vos__head">
        {page !== null
          ? <button type="button" className="ml-vos__back" onClick={back}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
              {page === "handle" || page === "email" || page === "blocked" ? "Cuenta" : "Vos"}
            </button>
          : <span className="ml-vos__spacer" />}
        <h2 ref={titleRef} tabIndex={-1} className="ml-vos__title">{page === null ? "Vos" : pageTitle[page]}</h2>
        {dock && p.onClose
          ? <button type="button" className="ml-vos__close" onClick={p.onClose} aria-label="Cerrar Vos">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          : <span className="ml-vos__spacer" />}
      </header>
      <div className="ml-vos__scroll">{body}</div>
    </section>
  );
}
