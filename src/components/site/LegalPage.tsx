/**
 * Legal pages (2026-11-30, required by Paddle): /terminos, /privacidad, /reembolsos. Server-rendered, no JS.
 * The seller's legal name lives in LEGAL (one place): Paddle checks that it matches the account.
 */
import React from "react";

export const LEGAL = {
  /** Who sells: the name on the Paddle account (person or company). */
  owner: process.env.NEXT_PUBLIC_LEGAL_NAME || "myLand",
  site: "myland.lol",
  email: "hola@myland.lol",
  country: "Argentina",
  updated: "30 de noviembre de 2026",
};

export function LegalLinks() {
  return (
    <nav aria-label="Legal" style={{ maxWidth: 960, margin: "48px auto 0", display: "flex", gap: 18, flexWrap: "wrap", justifyContent: "center", fontSize: 13, opacity: 0.7 }}>
      <a href="/pro">myLand Pro</a>
      <a href="/terminos">Términos</a>
      <a href="/privacidad">Privacidad</a>
      <a href="/reembolsos">Reembolsos</a>
      <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
    </nav>
  );
}

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="ml-legal">
      <style>{CSS}</style>
      <header className="ml-legal__top"><a href="/">myLand</a></header>
      <article>
        <h1>{title}</h1>
        <p className="ml-legal__date">Última actualización: {LEGAL.updated}</p>
        {children}
      </article>
      <LegalLinks />
    </main>
  );
}

const CSS = `
.ml-legal{min-height:100dvh;background:#0d0e10;color:#e6e6e6;font-family:var(--font-gf),Inter,system-ui,sans-serif;padding:0 16px 40px;box-sizing:border-box}
.ml-legal a{color:#C6F432}
.ml-legal__top{max-width:720px;margin:0 auto;padding:18px 0}
.ml-legal__top a{color:#fff;font-weight:700;font-size:18px;text-decoration:none}
.ml-legal article{max-width:720px;margin:16px auto 0;font-size:15px;line-height:1.65}
.ml-legal h1{font-size:clamp(28px,6vw,40px);font-weight:300;letter-spacing:-.02em;margin:0 0 4px;color:#fff}
.ml-legal h2{font-size:18px;font-weight:600;margin:28px 0 8px;color:#fff}
.ml-legal__date{color:rgba(230,230,230,.55);font-size:13px;margin:0 0 20px}
.ml-legal ul{padding-left:20px}
.ml-legal li{margin:4px 0}
`;
