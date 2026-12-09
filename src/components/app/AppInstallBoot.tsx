"use client";
/**
 * App instalable (2026-12-09): registra el service worker y, cada vez que alguien entra a myLand desde el navegador
 * (una vez por visita), muestra arriba «Descarga la app de myLand». Tocarlo lleva a /app (instrucciones del iPhone,
 * instalar en Android). No sale si ya está abierta como app, ni en /app, ni en las páginas legales, admin o login.
 */
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { bootAppInstall, isStandalone, currentPlatform } from "@/lib/appInstall";

const SEEN = "ml_app_promo_seen";
const SKIP = /^\/(app|admin|terminos|privacidad|reembolsos|login|auth|reset-password|setup|crear|dev|pro)(\/|$)/;

export default function AppInstallBoot() {
  const path = usePathname() || "/";
  const [show, setShow] = useState(false);
  const [phone, setPhone] = useState(true);
  useEffect(() => { bootAppInstall(); }, []);
  useEffect(() => {
    if (SKIP.test(path) || isStandalone()) return;
    try { if (sessionStorage.getItem(SEEN) || localStorage.getItem("ml_app_installed")) return; } catch { return; }
    const t = window.setTimeout(() => {
      try { sessionStorage.setItem(SEEN, "1"); } catch { /* */ }
      setPhone(currentPlatform() !== "desktop");
      setShow(true);
    }, 2500);
    return () => window.clearTimeout(t);
  }, [path]);
  useEffect(() => {
    if (!show) return;
    const t = window.setTimeout(() => setShow(false), 12000);
    return () => window.clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="ml ml-apppromo" data-mnemo-ui="" data-export-skip="" role="status">
      <a href="/app" className="ml-apppromo__main" onClick={() => setShow(false)}>
        <img src="/app/icon-192.png" alt="" width={40} height={40} />
        <span>
          <b>Descarga la app</b>
          <em>{phone ? "myLand en tu inicio, pantalla completa" : "myLand en su propia ventana"}</em>
        </span>
        <span className="ml-btn ml-btn--primary ml-btn--sm">Descargar</span>
      </a>
      <button type="button" className="ml-apppromo__x" aria-label="Cerrar" onClick={() => setShow(false)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
