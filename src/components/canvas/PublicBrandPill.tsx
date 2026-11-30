"use client";
/**
 * Perfil público en compu (2026-11-06, pedido del usuario): reemplaza la
 * barra vieja de arriba (myLand · fecha · hora · @usuario) por la pastilla
 * del editor — flecha para volver, logo, myLand y el @usuario. La flecha
 * vuelve a la página anterior si se llegó desde myLand; si se entró directo
 * con el link, lleva al inicio.
 */
import { ProBadge } from "@/components/pro/ProBits";
import { proOf, type ProInfo } from "@/lib/proCore";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { VerifiedMark } from "@/components/verify/Verify";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { T } from "@/ui";
import { PresenceLabel } from "@/components/presence/Presence";

export default function PublicBrandPill({ handle, ownerId }: { handle?: string; ownerId?: string }) {
  const router = useRouter();
  // Verificación (2026-11-27): the tilde next to the @ of a verified account.
  const [verified, setVerified] = useState(false);
  const [pro, setPro] = useState<ProInfo | null>(null);
  useEffect(() => {
    if (!ownerId) return;
    let alive = true;
    createClient().from("verified_users").select("user_id").eq("user_id", ownerId).maybeSingle()
      .then(({ data }) => { if (alive) setVerified(!!data); }, () => {});
    // Pro (2026-11-30): their badge (and the Founder number) next to the tilde.
    createClient().from("pro_members").select("tier, serial, prefs, until").eq("user_id", ownerId).maybeSingle()
      .then(({ data }) => {
        const until = (data as { until?: string | null } | null)?.until;
        if (alive) setPro(data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null);
      }, () => {});
    return () => { alive = false; };
  }, [ownerId]);
  const back = () => {
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* no referrer */ }
    if (sameSite && window.history.length > 1) router.back();
    else router.push("/");
  };
  return (
    // The editor's capsule styles apply inside a [data-mnemo-ui] surface.
    <div {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip=""
      style={{ position: "fixed", top: 0, left: 0, zIndex: 2147480000, fontFamily: T.uiFont.sans }}>
    <div className="mn-capsule mn-capsule--brand" style={{ position: "fixed", top: T.ui.size.dockMargin, left: T.ui.size.dockMargin, paddingLeft: 4 }}>
      <button type="button" className="mn-gbtn" onClick={back} aria-label="Volver" title="Volver">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <img src="/logo.webp" alt="" width={34} height={34} draggable={false} className="mn-capsule__logo" />
      <span className="mn-capsule__name">myLand</span>
      {handle && <span className="mn-capsule__path" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>@{handle}{verified && <span title="Cuenta verificada" aria-label="Cuenta verificada" style={{ display: "inline-flex" }}><VerifiedMark size={15} /></span>}<ProBadge pro={pro} size={18} serial /></span>}
      {/* Presencia (2026-11-28): En vivo / Activo hace… */}
      {ownerId && <span style={{ marginLeft: 6, marginRight: 4 }}><PresenceLabel userId={ownerId} /></span>}
    </div>
    </div>
  );
}
