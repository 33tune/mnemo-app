"use client";
/**
 * Legal pages (2026-11-30, required by Paddle): /terminos, /privacidad, /reembolsos, in Spanish and English (the
 * page gets both texts and shows the one of the app language; ES/EN switch at the top). The seller lives in
 * src/lib/legal.ts.
 */
import React from "react";
import { setLang, type Lang } from "@/lib/i18n/lang";
import { useLang } from "@/lib/i18n/useLang";
import { LEGAL } from "@/lib/legal";


export function LangSwitch({ lang }: { lang: Lang }) {
  const btn = (l: Lang, label: string) => (
    <button type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
      style={{ appearance: "none", border: 0, borderRadius: 999, padding: "6px 10px", font: "600 12px/1 inherit", cursor: "pointer",
        background: lang === l ? "#C6F432" : "transparent", color: lang === l ? "#111" : "inherit" }}>{label}</button>
  );
  return (
    <div role="group" aria-label="Idioma / Language" style={{ display: "inline-flex", gap: 2, padding: 3, borderRadius: 999, border: "1px solid rgba(255,255,255,.18)" }}>
      {btn("es", "ES")}{btn("en", "EN")}
    </div>
  );
}

const LINKS: Record<Lang, [string, string][]> = {
  es: [["/pro", "myLand Pro"], ["/terminos", "Términos"], ["/privacidad", "Privacidad"], ["/reembolsos", "Reembolsos"]],
  en: [["/pro", "myLand Pro"], ["/terminos", "Terms"], ["/privacidad", "Privacy"], ["/reembolsos", "Refunds"]],
};

export function LegalLinks({ lang = "es" }: { lang?: Lang }) {
  return (
    <nav aria-label="Legal" data-no-i18n style={{ maxWidth: 960, margin: "48px auto 0", display: "flex", gap: 18, flexWrap: "wrap", justifyContent: "center", fontSize: 13, opacity: 0.7 }}>
      {LINKS[lang].map(([h, t]) => <a key={h} href={h}>{t}</a>)}
      <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
    </nav>
  );
}

export function LegalPage({ title, es, en }: { title: Record<Lang, string>; es: React.ReactNode; en: React.ReactNode }) {
  const lang = useLang();
  return (
    <main className="ml-legal" data-no-i18n lang={lang}>
      <style>{CSS}</style>
      <header className="ml-legal__top"><a href="/">myLand</a><LangSwitch lang={lang} /></header>
      <article>
        <h1>{title[lang]}</h1>
        <p className="ml-legal__date">{lang === "es" ? "Última actualización" : "Last updated"}: {LEGAL.updated[lang]}</p>
        {lang === "es" ? es : en}
      </article>
      <LegalLinks lang={lang} />
    </main>
  );
}

const CSS = `
.ml-legal{min-height:100dvh;background:#0d0e10;color:#e6e6e6;font-family:var(--font-gf),Inter,system-ui,sans-serif;padding:0 16px 40px;box-sizing:border-box}
.ml-legal a{color:#C6F432}
.ml-legal__top{max-width:720px;margin:0 auto;padding:18px 0;display:flex;justify-content:space-between;align-items:center}
.ml-legal__top>a{color:#fff;font-weight:700;font-size:18px;text-decoration:none}
.ml-legal article{max-width:720px;margin:16px auto 0;font-size:15px;line-height:1.65}
.ml-legal h1{font-size:clamp(28px,6vw,40px);font-weight:300;letter-spacing:-.02em;margin:0 0 4px;color:#fff}
.ml-legal h2{font-size:18px;font-weight:600;margin:28px 0 8px;color:#fff}
.ml-legal__date{color:rgba(230,230,230,.55);font-size:13px;margin:0 0 20px}
.ml-legal ul{padding-left:20px}
.ml-legal li{margin:4px 0}
.ml-legal nav a{color:inherit}
`;
