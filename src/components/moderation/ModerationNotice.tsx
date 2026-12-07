"use client";
/**
 * Moderador de imágenes (2026-11-29): the warning a person sees once, after the moderator deleted one of their
 * pictures (desnudos: the 2nd time; violencia explícita: the 1st). "Entendido" marks it seen.
 */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Notice = { id: number; kind: "nude" | "gore" };
const TEXT: Record<Notice["kind"], { title: string; body: string }> = {
  nude: { title: "Borramos una imagen tuya", body: "Tenía desnudos o contenido sexual, y eso no está permitido en myLand. Si vuelves a subir algo así, tu cuenta se va a suspender." },
  gore: { title: "Borramos una imagen tuya", body: "Tenía violencia explícita, y eso no está permitido en myLand. Si vuelves a subir algo así, tu cuenta se va a suspender." },
};

export default function ModerationNotice() {
  const [list, setList] = useState<Notice[]>([]);
  useEffect(() => {
    let on = true;
    const sb = createClient();
    const load = () => sb.auth.getSession().then(({ data }) => {
      if (!data.session) return;
      sb.rpc("my_moderation_notices").then(({ data: rows }) => { if (on && rows) setList(rows as Notice[]); }, () => {});
    });
    load();
    const iv = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 90_000);
    return () => { on = false; window.clearInterval(iv); };
  }, []);
  const n = list[0];
  if (!n) return null;
  const t = TEXT[n.kind] ?? TEXT.nude;
  const ok = () => {
    createClient().rpc("ack_moderation_notice", { p_id: n.id }).then(() => {}, () => {});
    setList(l => l.slice(1));
  };
  return (
    <div data-mnemo-ui="" data-export-skip="" role="alertdialog" aria-modal="true" aria-labelledby="ml-mod-title" aria-describedby="ml-mod-body"
      style={{ position: "fixed", inset: 0, zIndex: 2147483200, display: "grid", placeItems: "center", padding: 16, background: "rgba(6,6,10,.62)",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
      <div style={{ width: "min(400px, 100%)", borderRadius: 24, padding: "24px 22px 20px", background: "#17171b", color: "#f5f3f7",
        border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 30px 80px rgba(0,0,0,.55)" }}>
        <h2 id="ml-mod-title" style={{ margin: "0 0 8px", fontSize: 21, lineHeight: 1.2 }}>{t.title}</h2>
        <p id="ml-mod-body" style={{ margin: "0 0 18px", fontSize: 14.5, lineHeight: 1.5, color: "rgba(245,243,247,.78)" }}>{t.body}</p>
        <button type="button" autoFocus onClick={ok}
          style={{ width: "100%", height: 50, border: 0, borderRadius: 12, background: "linear-gradient(180deg,#9EDBFF 0%,#4AA8F5 48%,#1C7FE6 52%,#3FA0F2 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 0 .5px rgba(0,40,100,.85)", color: "#fff", textShadow: "0 -1px 0 rgba(0,50,120,.45)", font: "700 15px var(--v6-font, system-ui), sans-serif", cursor: "pointer" }}>
          Entendido
        </button>
      </div>
    </div>
  );
}
