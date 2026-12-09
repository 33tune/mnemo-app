"use client";
/**
 * Redes (2026-12-09, traído de la rama v6 con el look MyLand OS): las 46 redes en una grilla con buscador y, al
 * elegir una, «pega tu link»: el comienzo del link ya está escrito y solo pones tu usuario. «Pegar» lee el
 * portapapeles y se queda con el usuario cuando el link es de esa red. Las billeteras toman la dirección entera
 * (en la card el ícono la copia).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { NETWORKS, type Network } from "@/lib/networks";
import { PlatformIcon, detectPlatform, type Platform } from "./SocialIcons";
import { walletCoins, looksLikeBadWallet } from "@/lib/wallets";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DARK = ["#000000", "#181717", "#12161A", "#202830", "#36465D", "#3C3C3D"];
const tileBg = (n: Network) => (n.color && !DARK.includes(n.color) ? n.color : "#2a2a30");
/** Fondos claros (Snapchat, Kick…): el logo va oscuro para que se vea. */
const LIGHT = ["#FFFC00", "#53FC18", "#FFDD00", "#FFFFFF", "#ffffff"];
const glyph = (n: Network) => (n.color && LIGHT.includes(n.color) ? "#121015" : "#fff");

const Svg = ({ d, size = 16, sw = 2 }: { d: string; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const I = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  chevron: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  copy: "M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  check: "M5 12.5l4.5 4.5L19 7.5",
};

/** El usuario dentro de un link pegado de esta red, o null si es de otro sitio. */
export function userFromLink(n: Network, raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (n.wallet) return walletCoins(v) ? v : null;
  if (n.id === "gmail") { const m = v.replace(/^mailto:/i, "").match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/); return m ? m[0] : null; }
  if (detectPlatform(v) !== (n.id as Platform) && !(n.host && !/[/.]/.test(v))) return null;
  const bare = v.replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "");
  const pre = n.prefix.replace(/^www\./i, "");
  if (bare.toLowerCase().startsWith(pre.toLowerCase())) return bare.slice(pre.length).replace(/\/+$/, "") || null;
  if (!/[/.]/.test(v)) return v.replace(/^@/, "");
  return bare.replace(/\/+$/, "");
}

export function NetworkGrid({ onPick, onCustom }: { onPick: (n: Network) => void; onCustom: () => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => { const f = fold(q.trim()); return f ? NETWORKS.filter(n => fold(n.label).includes(f)) : NETWORKS; }, [q]);
  return (
    <div className="ml-net">
      <label className="ml-net__search">
        <Svg d={I.search} size={16} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar red social" aria-label="Buscar red social" />
      </label>
      <span className="ml-net__label">Elige una y pega tu link</span>
      <div className="ml-net__grid">
        {list.map(n => (
          <button key={n.id} type="button" className="ml-net__tile" onClick={() => onPick(n)} aria-label={n.label} title={n.label}>
            <span className="ml-net__icon" style={{ background: tileBg(n) }}><PlatformIcon platform={n.id as Platform} size={20} color={glyph(n)} /></span>
            <span className="ml-net__name">{n.label}</span>
          </button>
        ))}
        {!list.length && <p className="ml-net__none">No hay ninguna red con ese nombre.</p>}
      </div>
      <button type="button" className="ml-net__custom" onClick={onCustom}>
        <span className="ml-net__icon" style={{ background: "#3a3a42" }}><Svg d={I.globe} size={18} /></span>
        <span className="ml-net__customtxt"><b>Añadir URL personalizada</b><small>Tu propia URL, con su ícono</small></span>
        <Svg d={I.chevron} size={16} sw={2.4} />
      </button>
    </div>
  );
}

export function NetworkPaste({ n, onBack, onAdd }: { n: Network; onBack: () => void; onAdd: (url: string) => void }) {
  const [user, setUser] = useState("");
  const [found, setFound] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const tryClip = async () => {
    try {
      const t = await navigator.clipboard.readText();
      const u = userFromLink(n, t);
      if (u) { setUser(u); setFound(true); setErr(null); return; }
      setErr(`En tu portapapeles no hay un link de ${n.label}.`);
    } catch { setErr("No pudimos leer el portapapeles: pega con el teclado."); }
  };
  const url = n.wallet ? user.trim() : n.id === "gmail" ? `mailto:${user.trim()}` : `https://${n.prefix}${user.trim().replace(/^@/, "")}`;
  const add = () => {
    const u = user.trim();
    if (!u) return;
    if (n.wallet && (looksLikeBadWallet(u) || !walletCoins(u))) { setErr("Esa dirección de billetera no parece válida: revisa que esté completa."); return; }
    onAdd(url);
  };
  return (
    <div className="ml-net ml-net--paste">
      <button type="button" className="ml-net__back" onClick={onBack} aria-label="Volver a Redes"><Svg d={I.back} size={15} sw={2.4} />Redes</button>
      <span className="ml-net__big" style={{ background: tileBg(n) }}><PlatformIcon platform={n.id as Platform} size={36} color={glyph(n)} /></span>
      <h3 className="ml-net__title">{`Pega tu ${n.wallet ? "dirección" : "link"} de ${n.label}`}</h3>
      <div className="ml-net__field">
        {!n.wallet && n.id !== "gmail" && <span className="ml-net__prefix" data-no-i18n="">{n.prefix}</span>}
        <input ref={input} value={user}
          onChange={e => { const v = e.target.value; const u = /[/:]/.test(v) ? userFromLink(n, v) : null; setUser(u ?? v); setFound(false); setErr(null); }}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          aria-label={n.wallet ? "Dirección" : n.id === "gmail" ? "Correo" : "Usuario"}
          placeholder={n.wallet ? "Tu dirección" : n.id === "gmail" ? "tu@gmail.com" : "usuario"} data-no-i18n="" />
        <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={() => void tryClip()}><Svg d={I.copy} size={14} />Pegar</button>
      </div>
      {found && <p className="ml-net__ok"><Svg d={I.check} size={14} sw={2.6} />Lo encontramos en tu portapapeles</p>}
      {err && <p className="ml-net__err">{err}</p>}
      <button type="button" className="ml-btn ml-btn--primary ml-net__add" disabled={!user.trim()} onClick={add}>Agregar</button>
    </div>
  );
}
