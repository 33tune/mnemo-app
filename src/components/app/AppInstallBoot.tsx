"use client";
/**
 * App instalable (2026-12-09): registra el service worker y, cada vez que alguien entra a myLand desde el navegador
 * (cada vez que se abre o recarga la página), muestra arriba «Descarga la app». Tocarlo lleva a /app (instrucciones del
 * iPhone, instalar en Android). Nunca dentro de la app instalada, ni en /app, ni en las páginas legales, admin o login.
 */
import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { bootAppInstall, isStandalone, currentPlatform, canPromptInstall, promptInstall } from "@/lib/appInstall";

const SKIP = /^\/(app|admin|terminos|privacidad|reembolsos|login|auth|reset-password|setup|crear|visita|dev|pro|store)(\/|$)/;

export default function AppInstallBoot() {
  const path = usePathname() || "/";
  const [show, setShow] = useState(false);
  const [phone, setPhone] = useState(true);
  useEffect(() => { bootAppInstall(); }, []);
  // Una vez por entrada (al abrir o recargar), no en cada cambio de página dentro de myLand.
  const first = useRef(path);
  useEffect(() => {
    if (SKIP.test(first.current) || isStandalone()) return;
    const t = window.setTimeout(() => { setPhone(currentPlatform() !== "desktop"); setShow(true); }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => { if (SKIP.test(path)) setShow(false); }, [path]);
  useEffect(() => {
    if (!show) return;
    const t = window.setTimeout(() => setShow(false), 12000);
    return () => window.clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className={`ml ml-apppromo${phone ? "" : " ml-apppromo--desk"}`} data-mnemo-ui="" data-export-skip="" role="status">
      <a href="/app" className="ml-apppromo__main" onClick={e => {
        setShow(false);
        // Android / compu con el aviso del navegador listo: instala directo, sin pasar por /app.
        if (canPromptInstall()) { e.preventDefault(); void promptInstall(); }
      }}>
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
