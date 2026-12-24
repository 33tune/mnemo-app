"use client";
/**
 * /regalo/:code (2026-12-10): who opens a gift link sees who sent it and the message, and claims Premium with one
 * button (redeem_gift: verified account, not Premium yet, one use).
 */
import React, { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { loadMyPro } from "@/lib/pro";
import { track } from "@/lib/track";
import { PREMIUM_GIFT_CODE } from "@/lib/premiumGift";
import { PremiumGiftPage } from "@/components/sales/PremiumGift";
import { GiftIcon, OkIcon, PremiumBadge } from "./PremiumBits";

/** A new account (sign-up ends in the editor, not here) is brought back to its gift once, from <PendingGiftBoot/>. */
const PENDING = "ml_pending_gift";

export function PendingGiftBoot() {
  useEffect(() => {
    try {
      const code = localStorage.getItem(PENDING);
      if (!code || !/^[a-z0-9]{6,40}$/i.test(code) || !location.pathname.startsWith("/dashboard")) return;
      localStorage.removeItem(PENDING);
      location.href = `/regalo/${code}`;
    } catch { /* storage blocked */ }
  }, []);
  return null;
}

type Info = { from_handle: string | null; from_name: string | null; message: string | null; status: "open" | "used" | "revoked" };

const ERR: Record<string, string> = {
  verify_required: "Primero verifica tu cuenta (desde tu card) y vuelve a este link.",
  already_premium: "Tu cuenta ya es Premium. Pásale este link a otra persona.",
  used: "Este regalo ya se usó.",
  bad_code: "Este link de regalo no existe o ya no sirve.",
};

export function GiftRedeem({ code }: { code: string }) {
  // Los regalos de ahora (Creem, 2026-12-24) tienen su propia pantalla; los viejos de Paddle siguen con esta.
  if (PREMIUM_GIFT_CODE.test(code)) return <PremiumGiftPage code={code} onSignup={() => { try { localStorage.setItem(PENDING, code); } catch { /* private mode */ } }} />;
  return <PremiumRedeem code={code} />;
}
function PremiumRedeem({ code }: { code: string }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [info, setInfo] = useState<Info | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sb = createClient();
    void sessionUser(sb).then(setUser, () => setUser(null));
    void sb.rpc("gift_info", { p_code: code }).then(({ data }) => setInfo(((data as Info[] | null) ?? [])[0] ?? null), () => setInfo(null));
  }, [code]);

  const claim = async () => {
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("redeem_gift", { p_code: code });
    setBusy(false);
    if (error) { const k = Object.keys(ERR).find(x => error.message.includes(x)); setErr(k ? ERR[k] : "No se pudo canjear. Prueba de nuevo en un rato."); return; }
    track("gift_redeem");
    await loadMyPro(true);
    setDone(true);
  };

  const from = info?.from_handle ? `@${info.from_handle}` : "Alguien";
  const next = encodeURIComponent(`/regalo/${code}`);

  return (
    <main className="ml ml-gift" data-no-i18n>
      <style>{CSS}</style>
      <section className="gf-win ml-glasswin ml-gift__win" aria-labelledby="ml-gift-h">
        <div className="gf-head"><h1 className="gf-title" style={{ flex: 1 }}>Regalo</h1></div>
        <div className="ml-gift__body">
          {info === undefined ? <p className="ml-gift__muted">Cargando…</p>
            : info === null || info.status === "revoked" ? (<>
              <h2 id="ml-gift-h">Este link no sirve</h2>
              <p className="ml-gift__muted">El regalo no existe o se canceló.</p>
              <a className="ml-btn ml-btn--secondary" href="/">Ir a myLand</a>
            </>) : done ? (<>
              <PremiumBadge size={72} title={null} />
              <h2 id="ml-gift-h">Ya eres Premium</h2>
              <p className="ml-gift__muted">Gracias a {from}. Tu insignia ya está al lado de tu @: prende tus efectos y publica tu card.</p>
              <a className="ml-btn ml-btn--primary ml-btn--lg" href="/dashboard">Ir a mi card</a>
            </>) : (<>
              <span className="ml-gift__icon"><GiftIcon size={84} /></span>
              <h2 id="ml-gift-h">{from} te regaló myLand Premium</h2>
              {info.message && <blockquote className="ml-gift__msg">{info.message}</blockquote>}
              <ul className="ml-gift__checks">
                {["Insignia verificada al lado de tu @", "Efectos de card y animaciones", "3 stickers y 3 imágenes", "Posts con tu estilo"].map(x => <li key={x}><OkIcon />{x}</li>)}
              </ul>
              {info.status === "used" ? <p className="ml-gift__warn">Este regalo ya se usó.</p>
                : user === null ? (<>
                  <a className="ml-gift__gel" href={`/login?mode=register&next=${next}`} onClick={() => { try { localStorage.setItem(PENDING, code); } catch { /* private mode */ } }}>Crear mi cuenta y canjear</a>
                  <a className="ml-gift__link" href={`/login?mode=login&next=${next}`}>Ya tengo cuenta</a>
                </>) : (
                  <button type="button" className="ml-gift__gel" disabled={busy || user === undefined} onClick={claim}>{busy ? "Canjeando…" : "Canjear mi Premium"}</button>
                )}
              {err && <p className="ml-gift__warn" role="alert">{err}</p>}
              <p className="ml-gift__fine">De por vida. No se cobra nada.</p>
            </>)}
        </div>
      </section>
    </main>
  );
}

const CSS = `
.ml-gift{min-height:100dvh;display:grid;place-items:center;padding:20px;background:radial-gradient(900px 500px at 20% 10%,rgba(255,92,154,.3),transparent 60%),radial-gradient(800px 600px at 85% 80%,rgba(110,140,255,.3),transparent 60%),linear-gradient(160deg,#2a1b33,#121015 60%)}
.ml-gift__win{width:min(440px,100%);border-radius:14px}
.ml-gift__body{display:flex;flex-direction:column;align-items:center;gap:12px;padding:30px 26px 24px;text-align:center;background:var(--ml-panel);border-radius:9px;color:var(--ml-ink)}
.ml-gift__body h2{margin:4px 0 0;font:800 24px/1.2 var(--ml-font);letter-spacing:-.02em}
.ml-gift__icon{color:var(--ml-prem-lima);filter:drop-shadow(0 0 22px rgba(198,244,50,.45))}
.ml-gift__muted{margin:0;font:450 14.5px/1.5 var(--ml-font);color:var(--ml-ink-2)}
.ml-gift__msg{margin:4px 0 0;padding:12px 16px;border-radius:14px;font:500 15px/1.45 var(--ml-font);background:var(--ml-well);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);max-width:100%;overflow-wrap:anywhere}
.ml-gift__checks{list-style:none;margin:6px 0 8px;padding:0;display:flex;flex-direction:column;gap:10px;text-align:left}
.ml-gift__checks li{display:flex;gap:10px;font:500 14.5px var(--ml-font)}
.ml-gift__gel{display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:52px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;font:750 16px var(--ml-font);color:var(--ml-prem-lima-ink)!important;background:var(--ml-prem-gel);box-shadow:var(--ml-prem-gel-edge)}
.ml-gift__gel:disabled{opacity:.55;cursor:default}
.ml-gift__link{font:600 14px var(--ml-font)}
.ml-gift__warn{margin:0;font:500 13.5px/1.4 var(--ml-font);color:#FFB86B}
.ml-gift__fine{margin:4px 0 0;font:500 12.5px var(--ml-font);color:var(--ml-ink-3)}
`;
