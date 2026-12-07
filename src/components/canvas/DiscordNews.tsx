"use client";
/**
 * Comunidad en Discord (2026-12-03, pedido del usuario): once per browser, to everyone who opens myLand (their own room
 * or someone's profile), an invitation to the myLand Discord server. It takes the place of the other news that visit.
 */
import React, { useEffect, useRef } from "react";

export const DISCORD_URL = "https://discord.gg/jDknjJWbv";
export const DISCORD_NEWS_KEY = "mnemo_news_2026_12_03_discord";
export function discordNewsDue(): boolean { try { return !localStorage.getItem(DISCORD_NEWS_KEY); } catch { return false; } }
const markSeen = () => { try { localStorage.setItem(DISCORD_NEWS_KEY, "1"); } catch { /* blocked */ } };

const BLURPLE = "#5865F2";

/** Discord's logo mark (brand asset, used as Discord's guidelines allow for "join our server" buttons). */
export function DiscordLogo({ size = 22, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden>
      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
    </svg>
  );
}

export default function DiscordNews({ onClose }: { onClose: () => void }) {
  const btn = useRef<HTMLAnchorElement>(null);
  const close = () => { markSeen(); onClose(); };
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482100, background: "rgba(6,6,10,.6)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)",
        display: "grid", placeItems: "center", padding: 16, fontFamily: "var(--gf-font, system-ui, sans-serif)", color: "#f5f3f7" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mnemo-discord-title"
        style={{ width: "min(400px, 100%)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", boxSizing: "border-box", borderRadius: 28,
          background: "rgba(22,22,26,.97)", border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 30px 80px rgba(0,0,0,.55)" }}>
        <div style={{ position: "relative", padding: "34px 24px 26px", borderRadius: "28px 28px 0 0", overflow: "hidden", textAlign: "center",
          background: `radial-gradient(120% 100% at 50% 0%, #7983f5 0%, ${BLURPLE} 45%, #3c45a5 100%)` }}>
          <span style={{ display: "inline-grid", placeItems: "center", width: 84, height: 84, borderRadius: 26,
            background: "linear-gradient(180deg, rgba(255,255,255,.28), rgba(255,255,255,.08))", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 10px 30px rgba(20,24,80,.45)" }}>
            <DiscordLogo size={50} color="#ffffff" />
          </span>
          <div style={{ marginTop: 14, font: "700 13px/1 var(--gf-font, system-ui)", color: "rgba(255,255,255,.92)", letterSpacing: ".02em" }}>Servidor oficial de myLand</div>
        </div>
        <div style={{ padding: "20px 24px 22px" }}>
          <span style={{ display: "inline-block", font: "800 10.5px/1 var(--gf-font, system-ui)", letterSpacing: ".1em", padding: "6px 10px", borderRadius: 999, background: "linear-gradient(180deg,#FF8FC4,#E2367F)", color: "#fff", boxShadow: "0 0 0 1.5px #fff" }}>COMUNIDAD</span>
          <h2 id="mnemo-discord-title" style={{ margin: "12px 0 6px", fontSize: 24, lineHeight: 1.15, letterSpacing: "-.4px" }}>Únete a la comunidad de myLand</h2>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: "rgba(245,243,247,.74)" }}>
            Conoce a otras personas de myLand, comparte ideas y ayúdanos a darle forma a lo que viene. Te esperamos en nuestro servidor de Discord.
          </p>
          <a ref={btn} href={DISCORD_URL} target="_blank" rel="noopener noreferrer" onClick={() => markSeen()}
            style={{ marginTop: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, height: 48, borderRadius: 999, textDecoration: "none",
              background: `linear-gradient(180deg, #6d78f6 0%, ${BLURPLE} 55%, #4b55d6 100%)`, color: "#fff", font: "800 15.5px var(--gf-font, system-ui)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), 0 8px 22px rgba(88,101,242,.35)" }}>
            <DiscordLogo size={22} color="#ffffff" />Unirme
          </a>
          <button type="button" onClick={close}
            style={{ marginTop: 8, width: "100%", height: 36, border: 0, background: "transparent", color: "rgba(245,243,247,.55)", font: "600 13px var(--gf-font, system-ui)", cursor: "pointer" }}>
            Ahora no
          </button>
        </div>
      </div>
    </div>
  );
}
