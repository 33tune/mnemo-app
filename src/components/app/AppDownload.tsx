"use client";
/**
 * /app (2026-12-09): descargar myLand como app. Detecta el teléfono:
 *  - iPhone / iPad en Safari: los 3 pasos de Compartir › Agregar a inicio, dibujados.
 *  - iPhone en Chrome, Instagram, TikTok…: primero abrir en Safari (copiar el link).
 *  - Android y compu: botón «Instalar myLand» (el aviso del navegador); si el navegador no lo ofrece, el menú ⋮.
 */
import React, { useEffect, useState } from "react";
import { canPromptInstall, currentPlatform, inAppBrowser, isStandalone, onInstallChange, promptInstall, type Platform } from "@/lib/appInstall";

const Svg = ({ d, size = 20, sw = 2 }: { d: string; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const I = {
  share: "M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1",
  plusSq: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8",
  check: "M5 12.5l4.5 4.5L19 7.5",
  dots: "M12 5h.01M12 12h.01M12 19h.01",
  down: "M12 4v12M7 11l5 5 5-5M5 20h14",
  copy: "M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
};
const URL_TEXT = "myland.lol/app";

export default function AppDownload() {
  const [pf, setPf] = useState<Platform | null>(null);
  const [can, setCan] = useState(false);
  const [done, setDone] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setPf(currentPlatform()); setDone(isStandalone()); setInApp(inAppBrowser()); setCan(canPromptInstall());
    return onInstallChange(() => setCan(canPromptInstall()));
  }, []);
  const install = async () => { if (await promptInstall()) setDone(true); };
  const copy = () => {
    void navigator.clipboard?.writeText(`https://www.${URL_TEXT}`).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }, () => {});
  };
  const tabs: [Platform, string][] = [["ios", "iPhone"], ["android", "Android"], ["desktop", "Compu"]];
  const shown: Platform | null = pf === "ios-other" && !inApp ? "ios-other" : pf;
  const tabOf = shown === "ios-other" ? "ios" : shown;

  return (
    <main className="ml ml-appdl" data-mnemo-ui="">
      <div className="ml-appdl__hero">
        <img src="/app/icon-192.png" alt="" width={96} height={96} className="ml-appdl__icon" />
        <h1>myLand en tu inicio</h1>
        <p>Se abre en pantalla completa, como una app. Sin tiendas y gratis.</p>
      </div>

      {done ? (
        <section className="ml-appdl__card">
          <div className="ml-appdl__ok"><Svg d={I.check} size={26} sw={2.6} /></div>
          <h2>Ya tienes la app</h2>
          <p>Ábrela desde el ícono de myLand en tu inicio.</p>
          <a className="ml-btn ml-btn--primary ml-btn--block" href="/">Entrar a myLand</a>
        </section>
      ) : !shown ? null : (
        <>
          <div className="ml-seg ml-appdl__tabs" role="tablist" style={{ ["--ml-seg-n" as string]: 3, ["--ml-seg-i" as string]: tabs.findIndex(t => t[0] === tabOf) } as React.CSSProperties}>
            <span className="ml-seg__pill" aria-hidden />
            {tabs.map(([id, label]) => <button key={id} type="button" role="tab" className="ml-seg__tab" aria-selected={tabOf === id} onClick={() => setPf(id)}>{label}</button>)}
          </div>

          {inApp && (
            <section className="ml-appdl__card ml-appdl__warn">
              <h2>Ábrelo en tu navegador</h2>
              <p>{pf === "ios" || pf === "ios-other" ? "Desde Instagram o TikTok no se puede instalar. Toca ⋯ arriba y elige «Abrir en el navegador», o copia el link y pégalo en Safari." : "Desde Instagram o TikTok no se puede instalar. Toca ⋮ arriba y elige «Abrir en Chrome», o copia el link y pégalo en Chrome."}</p>
              <button type="button" className="ml-btn ml-btn--secondary ml-btn--block" onClick={copy}><Svg d={copied ? I.check : I.copy} size={16} />{copied ? "Link copiado" : `Copiar ${URL_TEXT}`}</button>
            </section>
          )}

          {shown === "ios-other" && (
            <section className="ml-appdl__card">
              <h2>Primero, ábrelo en Safari</h2>
              <p>En el iPhone, myLand se agrega al inicio desde Safari. Copia el link, abre Safari y pégalo arriba.</p>
              <button type="button" className="ml-btn ml-btn--secondary ml-btn--block" onClick={copy}><Svg d={copied ? I.check : I.copy} size={16} />{copied ? "Link copiado" : `Copiar ${URL_TEXT}`}</button>
            </section>
          )}

          {tabOf === "ios" && (
            <section className="ml-appdl__card">
              <h2>En el iPhone o iPad</h2>
              <ol className="ml-appdl__steps">
                <li><span className="ml-appdl__n">1</span><div><b>Toca Compartir</b><span>El cuadrado con la flecha <i className="ml-appdl__chip"><Svg d={I.share} size={16} /></i>, abajo en Safari (en el iPad, arriba).</span></div></li>
                <li><span className="ml-appdl__n">2</span><div><b>Agregar a inicio</b><span>Baja en la lista y toca <i className="ml-appdl__chip ml-appdl__chip--wide"><Svg d={I.plusSq} size={16} />Agregar a inicio</i></span></div></li>
                <li><span className="ml-appdl__n">3</span><div><b>Toca Agregar</b><span>Arriba a la derecha. Listo: myLand queda en tu inicio con su ícono.</span></div></li>
              </ol>
              {shown === "ios" && !inApp && <div className="ml-appdl__point" aria-hidden><Svg d={I.down} size={22} sw={2.4} /></div>}
            </section>
          )}

          {tabOf === "android" && (
            <section className="ml-appdl__card">
              <h2>En Android</h2>
              {can && pf === "android" ? (
                <>
                  <p>Un toque y queda en tu inicio, con su ícono.</p>
                  <button type="button" className="ml-btn ml-btn--primary ml-btn--lg ml-btn--block" onClick={() => void install()}><Svg d={I.down} size={18} />Instalar myLand</button>
                </>
              ) : (
                <ol className="ml-appdl__steps">
                  <li><span className="ml-appdl__n">1</span><div><b>Abre el menú de Chrome</b><span>Los tres puntos <i className="ml-appdl__chip"><Svg d={I.dots} size={16} sw={3} /></i> arriba a la derecha.</span></div></li>
                  <li><span className="ml-appdl__n">2</span><div><b>Instalar app</b><span>Toca «Instalar app» o «Agregar a la pantalla principal».</span></div></li>
                  <li><span className="ml-appdl__n">3</span><div><b>Confirma</b><span>Toca «Instalar». myLand queda en tu inicio.</span></div></li>
                </ol>
              )}
            </section>
          )}

          {tabOf === "desktop" && (
            <section className="ml-appdl__card">
              <h2>En la compu</h2>
              {can && pf === "desktop" ? (
                <>
                  <p>Se abre en su propia ventana, sin pestañas.</p>
                  <button type="button" className="ml-btn ml-btn--primary ml-btn--lg ml-btn--block" onClick={() => void install()}><Svg d={I.down} size={18} />Instalar myLand</button>
                </>
              ) : (
                <ol className="ml-appdl__steps">
                  <li><span className="ml-appdl__n">1</span><div><b>Chrome o Edge</b><span>Toca el ícono de instalar al final de la barra de direcciones, o el menú ⋮ › «Instalar myLand».</span></div></li>
                  <li><span className="ml-appdl__n">2</span><div><b>Safari en Mac</b><span>Archivo › «Agregar al Dock».</span></div></li>
                </ol>
              )}
            </section>
          )}
        </>
      )}
      <a className="ml-appdl__back" href="/">Seguir en el navegador</a>
    </main>
  );
}
