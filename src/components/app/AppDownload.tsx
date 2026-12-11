"use client";
/**
 * /app (2026-12-09): descargar myLand como app. Detecta el teléfono y el navegador:
 *  - Android: botón «Descargar myLand» siempre. Si el navegador ofrece instalar, un toque abre su aviso; si no, se
 *    abren los pasos de su menú (Chrome, Samsung Internet, Firefox).
 *  - iPhone / iPad: los pasos exactos según la versión de Safari (26 con «⋯», 16.4–18 con Compartir), dibujados como
 *    se ven en la pantalla. En Chrome del iPhone, sus propios pasos o abrir en Safari.
 *  - Compu: Mac con Safari 17+ (Agregar al Dock), Chrome, Edge; Firefox no instala.
 */
import React, { useEffect, useRef, useState } from "react";
import {
  canPromptInstall, currentPlatform, desktopBrowser, inAppBrowser, isMacUA, isStandalone, onInstallChange, promptInstall,
  safariMajor, type Platform,
} from "@/lib/appInstall";

const Svg = ({ d, size = 20, sw = 2 }: { d: string; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const I = {
  share: "M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1",
  plusSq: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8",
  check: "M5 12.5l4.5 4.5L19 7.5",
  dotsV: "M12 5h.01M12 12h.01M12 19h.01",
  dotsH: "M5 12h.01M12 12h.01M19 12h.01",
  down: "M12 4v12M7 11l5 5 5-5M5 20h14",
  copy: "M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  back: "M15 6l-6 6 6 6", fwd: "M9 6l6 6-6 6",
  book: "M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z",
  tabs: "M8 8h12v12H8zM4 16V4h12",
  menu: "M4 7h16M4 12h16M4 17h16",
  install: "M3 5h18v11H3zM8 20h8M12 7v6M9 10l3 3 3-3",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
};
const URL_TEXT = "myland.lol/app";

type Step = { title: string; text: React.ReactNode; art?: React.ReactNode };

function Steps({ list }: { list: Step[] }) {
  return (
    <ol className="ml-appdl__steps">
      {list.map((s, k) => (
        <li key={k}>
          <span className="ml-appdl__n">{k + 1}</span>
          <div>
            <b>{s.title}</b>
            <span>{s.text}</span>
            {s.art && <div className="ml-appdl__art" aria-hidden>{s.art}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Un ícono de barra como se ve en la pantalla; `on` = el que hay que tocar (con un anillo que late). */
const Btn = ({ d, on, sw = 2 }: { d: string; on?: boolean; sw?: number }) => (
  <span className={on ? "ml-appdl__ico ml-appdl__ico--on" : "ml-appdl__ico"}><Svg d={d} size={18} sw={sw} /></span>
);
const Chip = ({ d, children, sw }: { d?: string; children?: React.ReactNode; sw?: number }) => (
  <i className={children ? "ml-appdl__chip ml-appdl__chip--wide" : "ml-appdl__chip"}>{d && <Svg d={d} size={15} sw={sw} />}{children}</i>
);

/* ── Dibujos de cada paso ── */
const SafariBar = () => (
  <div className="ml-appdl__mock ml-appdl__mock--bar">
    <div className="ml-appdl__url"><Svg d={I.lock} size={11} />myland.lol</div>
    <div className="ml-appdl__row"><Btn d={I.back} /><Btn d={I.fwd} /><Btn d={I.share} on /><Btn d={I.book} /><Btn d={I.tabs} /></div>
  </div>
);
const Safari26Bar = () => (
  <div className="ml-appdl__mock ml-appdl__mock--bar">
    <div className="ml-appdl__row"><Btn d={I.back} /><div className="ml-appdl__url ml-appdl__url--pill"><Svg d={I.lock} size={11} />myland.lol</div><Btn d={I.dotsH} on sw={3} /></div>
  </div>
);
const Safari26Menu = () => (
  <div className="ml-appdl__mock ml-appdl__mock--list">
    <div className="ml-appdl__item ml-appdl__item--on"><Svg d={I.share} size={16} />Compartir</div>
    <div className="ml-appdl__item"><Svg d={I.book} size={16} />Agregar a favoritos</div>
    <div className="ml-appdl__item"><Svg d={I.tabs} size={16} />Nueva pestaña</div>
  </div>
);
const ShareSheet = () => (
  <div className="ml-appdl__mock ml-appdl__mock--list">
    <div className="ml-appdl__item"><Svg d={I.copy} size={16} />Copiar</div>
    <div className="ml-appdl__item"><Svg d={I.star} size={16} />Agregar a favoritos</div>
    <div className="ml-appdl__item ml-appdl__item--on"><Svg d={I.plusSq} size={16} />Agregar a inicio</div>
  </div>
);
const AddHeader = ({ toggle }: { toggle?: boolean }) => (
  <div className="ml-appdl__mock ml-appdl__mock--list">
    <div className="ml-appdl__head"><span>Cancelar</span><b>Agregar a inicio</b><span className="ml-appdl__hot">Agregar</span></div>
    <div className="ml-appdl__item"><img src="/app/icon-192.png" alt="" width={28} height={28} style={{ borderRadius: 7 }} />myLand</div>
    {toggle && <div className="ml-appdl__item">Abrir como app web<span className="ml-appdl__sw" /></div>}
  </div>
);
const HomeIcon = () => (
  <div className="ml-appdl__mock ml-appdl__mock--home">
    {[0, 1, 2].map(k => <span key={k} className="ml-appdl__app" />)}
    <span className="ml-appdl__app ml-appdl__app--me"><img src="/app/icon-192.png" alt="" width={44} height={44} /><em>myLand</em></span>
  </div>
);
const ChromeBar = () => (
  <div className="ml-appdl__mock ml-appdl__mock--bar">
    <div className="ml-appdl__row"><div className="ml-appdl__url ml-appdl__url--pill"><Svg d={I.lock} size={11} />myland.lol</div><Btn d={I.tabs} /><Btn d={I.dotsV} on sw={3} /></div>
  </div>
);
const ChromeMenu = () => (
  <div className="ml-appdl__mock ml-appdl__mock--list">
    <div className="ml-appdl__item"><Svg d={I.star} size={16} />Favoritos</div>
    <div className="ml-appdl__item"><Svg d={I.down} size={16} />Descargas</div>
    <div className="ml-appdl__item ml-appdl__item--on"><Svg d={I.install} size={16} />Agregar a la pantalla principal</div>
  </div>
);
const ChromeDeskBar = () => (
  <div className="ml-appdl__mock ml-appdl__mock--bar">
    <div className="ml-appdl__row"><div className="ml-appdl__url ml-appdl__url--pill"><Svg d={I.lock} size={11} />myland.lol<span style={{ flex: 1 }} /><Btn d={I.install} on /></div><Btn d={I.dotsV} sw={3} /></div>
  </div>
);
const MacMenu = () => (
  <div className="ml-appdl__mock ml-appdl__mock--list">
    <div className="ml-appdl__head ml-appdl__head--mac"><b>Archivo</b><span>Edición</span><span>Visualización</span></div>
    <div className="ml-appdl__item">Nueva ventana</div>
    <div className="ml-appdl__item ml-appdl__item--on"><Svg d={I.plusSq} size={16} />Agregar al Dock…</div>
  </div>
);

export default function AppDownload() {
  const [pf, setPf] = useState<Platform | null>(null);
  const [can, setCan] = useState(false);
  const [done, setDone] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [help, setHelp] = useState(false);
  const [ua, setUa] = useState("");
  const helpRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setPf(currentPlatform()); setDone(isStandalone()); setInApp(inAppBrowser()); setCan(canPromptInstall()); setUa(navigator.userAgent);
    return onInstallChange(() => setCan(canPromptInstall()));
  }, []);
  useEffect(() => { if (help) helpRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [help]);

  const download = async () => {
    if (can) { if (await promptInstall()) setDone(true); return; }
    setHelp(true);
  };
  const copy = () => {
    void navigator.clipboard?.writeText(`https://www.${URL_TEXT}`).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }, () => {});
  };
  const tabs: [Platform, string][] = [["ios", "iPhone"], ["android", "Android"], ["desktop", "Compu"]];
  const tabOf = pf === "ios-other" ? "ios" : pf;
  const sv = safariMajor(ua) ?? 0;
  const chromeIOS = /CriOS/.test(ua);
  const samsung = /SamsungBrowser/.test(ua);
  const firefox = /Firefox|FxiOS/.test(ua);
  const mac = isMacUA(ua) && pf === "desktop";
  const db = desktopBrowser(ua);

  const iosSteps: Step[] = sv >= 26 ? [
    { title: "Toca «⋯» abajo a la derecha", text: "Está al lado de la barra con la dirección. Si no ves la barra, toca abajo de la pantalla para que aparezca.", art: <Safari26Bar /> },
    { title: "Toca «Compartir»", text: "Es la primera opción del menú.", art: <Safari26Menu /> },
    { title: "Toca «Agregar a inicio»", text: <>Desliza la hoja hacia arriba: está debajo de «Agregar a favoritos». Si no aparece, toca «Ver más».</>, art: <ShareSheet /> },
    { title: "Deja prendido «Abrir como app web» y toca «Agregar»", text: "«Agregar» está arriba a la derecha.", art: <AddHeader toggle /> },
    { title: "Ábrela desde tu inicio", text: "El ícono del zorrito queda en tu pantalla de inicio (a veces en la última página). Ábrela siempre desde ahí: se ve en pantalla completa.", art: <HomeIcon /> },
  ] : [
    { title: "Toca Compartir", text: <>El cuadrado con la flecha <Chip d={I.share} />, en la barra de abajo de Safari. En el iPad está arriba a la derecha. Si no ves la barra, toca abajo de la pantalla.</>, art: <SafariBar /> },
    { title: "Toca «Agregar a inicio»", text: <>Desliza la hoja hacia arriba y baja hasta <Chip d={I.plusSq}>Agregar a inicio</Chip>. Si no está, toca «Editar acciones…» al final y agrégala.</>, art: <ShareSheet /> },
    { title: "Toca «Agregar»", text: "Arriba a la derecha. Puedes dejar el nombre myLand.", art: <AddHeader /> },
    { title: "Ábrela desde tu inicio", text: "El ícono del zorrito queda en tu pantalla de inicio (a veces en la última página). Ábrela siempre desde ahí: se ve en pantalla completa.", art: <HomeIcon /> },
  ];
  const chromeIosSteps: Step[] = [
    { title: "Toca Compartir", text: <>El ícono <Chip d={I.share} /> arriba a la derecha, dentro de la barra de dirección de Chrome.</> },
    { title: "Toca «Agregar a inicio»", text: "Baja en la hoja hasta verlo.", art: <ShareSheet /> },
    { title: "Toca «Agregar»", text: "Arriba a la derecha. El ícono queda en tu inicio.", art: <AddHeader /> },
  ];
  const androidSteps: Step[] = samsung ? [
    { title: "Abre el menú", text: <>Toca <Chip d={I.menu} /> abajo a la derecha de Samsung Internet.</> },
    { title: "Toca «Agregar página a»", text: "Y después «Pantalla de inicio»." },
    { title: "Toca «Agregar»", text: "El ícono de myLand queda en tu inicio." },
  ] : firefox ? [
    { title: "Abre el menú", text: <>Toca <Chip d={I.dotsV} sw={3} /> de Firefox.</> },
    { title: "Toca «Instalar»", text: "O «Agregar a la pantalla de inicio»." },
    { title: "Confirma", text: "Toca «Agregar». El ícono queda en tu inicio." },
  ] : [
    { title: "Abre el menú de Chrome", text: <>Los tres puntos <Chip d={I.dotsV} sw={3} /> arriba a la derecha.</>, art: <ChromeBar /> },
    { title: "Toca «Agregar a la pantalla principal»", text: "En algunos teléfonos dice «Instalar app».", art: <ChromeMenu /> },
    { title: "Toca «Instalar»", text: "Y después «Agregar» si te lo pregunta. myLand queda en tu inicio, con su ícono.", art: <HomeIcon /> },
  ];
  const deskSteps: Step[] = mac && db === "safari" ? (sv >= 17 ? [
    { title: "En la barra de menús, abre «Archivo»", text: "Arriba de todo en la pantalla, con Safari abierto en myLand." },
    { title: "Elige «Agregar al Dock…»", text: <>También está en el botón Compartir <Chip d={I.share} /> de la barra de Safari.</>, art: <MacMenu /> },
    { title: "Haz clic en «Agregar»", text: "myLand queda en el Dock y en Aplicaciones, y se abre en su propia ventana." },
  ] : [
    { title: "Tu Safari es anterior a la versión 17", text: "Para agregar myLand al Dock hace falta macOS Sonoma o más nuevo. Si no, usa Chrome o Edge y sigue sus pasos." },
  ]) : db === "edge" ? [
    { title: "Abre el menú «…»", text: "Arriba a la derecha de Edge." },
    { title: "Ve a «Aplicaciones»", text: "Y elige «Instalar este sitio como aplicación»." },
    { title: "Haz clic en «Instalar»", text: "myLand se abre en su propia ventana y queda en tus aplicaciones." },
  ] : db === "firefox" ? [
    { title: "Firefox no instala apps web", text: "Abre myland.lol en Chrome, Edge o (en Mac) Safari y sigue los pasos de ese navegador." },
  ] : [
    { title: "Haz clic en el ícono de instalar", text: <>Al final de la barra de dirección de Chrome <Chip d={I.install} />. Si no está, abre el menú ⋮ › «Transmitir, guardar y compartir» › «Instalar página como app…».</>, art: <ChromeDeskBar /> },
    { title: "Haz clic en «Instalar»", text: "myLand se abre en su propia ventana, sin pestañas." },
    { title: "Ábrela cuando quieras", text: mac ? "Queda en Launchpad y en Aplicaciones › Apps de Chrome." : "Queda en el menú Inicio y puedes anclarla a la barra de tareas." },
  ];

  return (
    <main className="ml ml-appdl" data-mnemo-ui="">
      <div className="ml-appdl__hero">
        <img src="/app/icon-192.png" alt="" width={96} height={96} className="ml-appdl__icon" />
        <h1>Descarga myLand</h1>
        <p>Queda en tu inicio con su ícono y se abre en pantalla completa, como una app. Gratis y sin tiendas.</p>
      </div>

      {done ? (
        <section className="ml-appdl__card">
          <div className="ml-appdl__ok"><Svg d={I.check} size={26} sw={2.6} /></div>
          <h2>Ya tienes la app</h2>
          <p>Ábrela desde el ícono de myLand en tu inicio.</p>
          <a className="ml-btn ml-btn--primary ml-btn--block" href="/">Entrar a myLand</a>
        </section>
      ) : !pf ? null : (
        <>
          <div className="ml-seg ml-appdl__tabs" role="tablist" style={{ ["--ml-seg-n" as string]: 3, ["--ml-seg-i" as string]: tabs.findIndex(t => t[0] === tabOf) } as React.CSSProperties}>
            <span className="ml-seg__pill" aria-hidden />
            {tabs.map(([id, label]) => <button key={id} type="button" role="tab" className="ml-seg__tab" aria-selected={tabOf === id} onClick={() => { setPf(id); setHelp(false); }}>{label}</button>)}
          </div>

          {inApp && (
            <section className="ml-appdl__card ml-appdl__warn">
              <h2>Primero, ábrelo en tu navegador</h2>
              <p>{tabOf === "ios"
                ? "Desde Instagram o TikTok no se puede instalar. Toca ⋯ arriba a la derecha y elige «Abrir en el navegador externo», o copia el link y pégalo en Safari."
                : "Desde Instagram o TikTok no se puede instalar. Toca ⋮ arriba a la derecha y elige «Abrir en Chrome», o copia el link y pégalo en Chrome."}</p>
              <button type="button" className="ml-btn ml-btn--secondary ml-btn--block" onClick={copy}><Svg d={copied ? I.check : I.copy} size={16} />{copied ? "Link copiado" : `Copiar ${URL_TEXT}`}</button>
            </section>
          )}

          {tabOf === "ios" && (
            <section className="ml-appdl__card">
              <h2>{chromeIOS ? "En Chrome del iPhone" : sv >= 26 ? "En Safari (iOS 26)" : "En Safari del iPhone o iPad"}</h2>
              <Steps list={chromeIOS ? chromeIosSteps : iosSteps} />
              {pf === "ios-other" && !inApp && !chromeIOS && (
                <>
                  <p>Si no te aparece «Agregar a inicio», abre el link en Safari.</p>
                  <button type="button" className="ml-btn ml-btn--secondary ml-btn--block" onClick={copy}><Svg d={copied ? I.check : I.copy} size={16} />{copied ? "Link copiado" : `Copiar ${URL_TEXT}`}</button>
                </>
              )}
            </section>
          )}

          {tabOf === "android" && (
            <section className="ml-appdl__card">
              <h2>En Android</h2>
              <button type="button" className="ml-btn ml-btn--primary ml-btn--lg ml-btn--block" onClick={() => void download()}><Svg d={I.down} size={18} />Descargar myLand</button>
              <p className="ml-appdl__small">{can ? "Un toque y queda en tu inicio, con su ícono." : "Si no se abre la descarga, sigue estos pasos (tres toques):"}</p>
              {(help || !can) && <div ref={helpRef}><Steps list={androidSteps} /></div>}
            </section>
          )}

          {tabOf === "desktop" && (
            <section className="ml-appdl__card">
              <h2>{mac ? (db === "safari" ? "En Safari de la Mac" : db === "edge" ? "En Edge de la Mac" : db === "firefox" ? "En la Mac" : "En Chrome de la Mac") : db === "edge" ? "En Edge" : db === "firefox" ? "En la compu" : "En Chrome"}</h2>
              {can && <button type="button" className="ml-btn ml-btn--primary ml-btn--lg ml-btn--block" onClick={() => void download()}><Svg d={I.down} size={18} />Descargar myLand</button>}
              <Steps list={deskSteps} />
            </section>
          )}
        </>
      )}
      <a className="ml-appdl__back" href="/">Seguir en el navegador</a>
    </main>
  );
}
