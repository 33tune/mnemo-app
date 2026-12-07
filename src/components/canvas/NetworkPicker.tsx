"use client";
/**
 * v6 (5a/5b, 2026-12-07): «Redes y links» — the 46 networks in one grid (search on top), then «pega tu link»: the
 * network's prefix is already written, you paste / type your user. «Pegar» reads the clipboard and keeps only the user
 * when the link is of that network. Coins take the whole address (the icon in the card copies it).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { NETWORKS, type Network } from "@/lib/networks";
import { PlatformIcon, detectPlatform, type Platform } from "./SocialIcons";
import { walletCoins, looksLikeBadWallet } from "@/lib/wallets";
import { V6Icon } from "@/components/v6/icons";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tileBg = (n: Network) => (n.color && !["#000000", "#181717", "#12161A", "#202830", "#36465D", "#3C3C3D"].includes(n.color) ? n.color : "#2a2a30");

/** The user part of a pasted link of this network, or null when it is another site. */
export function userFromLink(n: Network, raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (n.wallet) return walletCoins(v) ? v : null;
  if (n.id === "gmail") { const m = v.replace(/^mailto:/i, "").match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/); return m ? m[0] : null; }
  if (detectPlatform(v) !== (n.id as Platform) && !(n.host && !/[/.]/.test(v))) return null;
  // Strip scheme, www and the prefix's host/path; what is left is the user.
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
    <div className="v6 v6-net">
      <label className="v6-search v6-net__search">
        <V6Icon name="search" size={17} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar red social" aria-label="Buscar red social" />
      </label>
      <span className="v6-label">Elige una y pega tu link</span>
      <div className="v6-net__grid">
        {list.map(n => (
          <button key={n.id} type="button" className="v6-net__tile v6-press" onClick={() => onPick(n)} aria-label={n.label} title={n.label}
            style={{ background: tileBg(n) }}>
            <PlatformIcon platform={n.id as Platform} size={22} color="#fff" />
          </button>
        ))}
        {!list.length && <p className="v6-net__none">No hay ninguna red con ese nombre.</p>}
      </div>
      <button type="button" className="v6-net__custom v6-press" onClick={onCustom}>
        <V6Icon name="globe" size={20} />
        <span><b>Añadir URL personalizada</b><small>Tu propia URL, con su ícono</small></span>
        <V6Icon name="chevron-right" size={17} stroke={2.4} />
      </button>
    </div>
  );
}

export function NetworkPaste({ n, onBack, onAdd }: { n: Network; onBack: () => void; onAdd: (url: string) => void }) {
  const [user, setUser] = useState("");
  const [found, setFound] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const tryClip = async (manual: boolean) => {
    try {
      const t = await navigator.clipboard.readText();
      const u = userFromLink(n, t);
      if (u) { setUser(u); setFound(true); setErr(null); return; }
      if (manual) setErr(`En tu portapapeles no hay un link de ${n.label}.`);
    } catch { if (manual) setErr("No pudimos leer el portapapeles: pega con el teclado."); }
  };
  const url = n.wallet ? user.trim() : n.id === "gmail" ? `mailto:${user.trim()}` : `https://${n.prefix}${user.trim().replace(/^@/, "")}`;
  const add = () => {
    const u = user.trim();
    if (!u) return;
    if (n.wallet && (looksLikeBadWallet(u) || !walletCoins(u))) { setErr("Esa dirección de billetera no parece válida: revisa que esté completa."); return; }
    onAdd(url);
  };
  return (
    <div className="v6 v6-net v6-net--paste">
      <button type="button" className="v6-back v6-press" onClick={onBack} aria-label="Volver a Redes">Redes</button>
      <span className="v6-net__big" style={{ background: tileBg(n) }}><PlatformIcon platform={n.id as Platform} size={40} color="#fff" /></span>
      <h3>{`Pega tu ${n.wallet ? "dirección" : "link"} de ${n.label}`}</h3>
      <div className="v6-net__field">
        {!n.wallet && <span className="v6-net__prefix" data-no-i18n="">{n.id === "gmail" ? "" : n.prefix}</span>}
        <input ref={input} value={user} onChange={e => { const v = e.target.value; const u = /[/:]/.test(v) ? userFromLink(n, v) : null; setUser(u ?? v); setFound(false); setErr(null); }}
          onKeyDown={e => { if (e.key === "Enter") add(); }} aria-label={n.wallet ? "Dirección" : n.id === "gmail" ? "Correo" : "Usuario"}
          placeholder={n.wallet ? "Tu dirección" : n.id === "gmail" ? "tu@gmail.com" : "usuario"} data-no-i18n="" />
        <button type="button" className="v6-btn v6-gel2 v6-press" onClick={() => void tryClip(true)}><V6Icon name="copy" size={14} />Pegar</button>
      </div>
      {found && <p className="v6-net__ok"><V6Icon name="check" size={14} stroke={2.6} />Lo encontramos en tu portapapeles</p>}
      {err && <p className="v6-net__err">{err}</p>}
      <button type="button" className="v6-btn v6-gel v6-press v6-net__add" disabled={!user.trim()} onClick={add}>Agregar</button>
    </div>
  );
}
