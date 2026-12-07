"use client";
/**
 * v6 Fase 3 (2026-12-07) — el Dock de la compu (handoff 7e): un estante de
 * vidrio abajo al centro. "Editar mi card" primero (68 px, gel azul) | Explorar
 * · Feed (globito rojo) · Widgets · Estudio Pro | tus favoritos. Un puntito
 * debajo marca lo que está abierto. Reemplaza la fila Explorar/Feed/Pro.
 */
import { useMemo } from "react";
import { V6Icon, type V6IconName } from "@/components/v6/icons";
import { useShortcuts } from "@/hooks/useShortcuts";
import { barShortcuts } from "@/lib/shortcuts";

export const DESKTOP_DOCK_H = 84;

export interface DockApp { key: string; label: string; icon: V6IconName; open?: boolean; badge?: number; onClick?: () => void; href?: string }

export default function DesktopDock({ first, apps, favs = true, left }: {
  /** El botón grande (Editar mi card / Mi myLand). */
  first: DockApp;
  apps: DockApp[];
  favs?: boolean;
  /** Centro del espacio libre (lo que dejan los paneles abiertos). */
  left: string;
}) {
  const sc = useShortcuts(favs);
  const people = useMemo(() => (sc.list ? barShortcuts(sc.list).slice(0, 6) : []), [sc.list]);
  return (
    <nav className="v6-ddock" data-mnemo-ui="" data-export-skip="" aria-label="Dock" style={{ left }}>
      <DockTile app={first} big />
      <span className="v6-ddock__div" aria-hidden="true" />
      {apps.map(a => <DockTile key={a.key} app={a} />)}
      {people.length > 0 && <span className="v6-ddock__div" aria-hidden="true" />}
      {people.map(s => (
        <a key={s.userId} className="v6-ddock__app v6-ddock__app--fav" href={`/${s.handle}`} title={`@${s.handle}`} aria-label={`${s.name} (@${s.handle})`} draggable={false}>
          <span className="v6-ddock__tile v6-ddock__tile--fav" style={{ borderRadius: s.pfpRadius, background: s.bg, color: s.nameColor }}>
            {s.photo ? <img src={s.photo} alt="" draggable={false} /> : (s.name || s.handle).slice(0, 1).toUpperCase()}
          </span>
          <span className="v6-ddock__tip" data-no-i18n="">@{s.handle}</span>
        </a>
      ))}
    </nav>
  );
}

function DockTile({ app, big }: { app: DockApp; big?: boolean }) {
  const body = (
    <>
      <span className={`v6-ddock__tile${big ? " v6-ddock__tile--big" : ""}`}>
        <V6Icon name={app.icon} size={big ? 26 : 21} />
        {!!app.badge && <span className="v6-ddock__badge">{app.badge > 99 ? "99+" : app.badge}</span>}
      </span>
      <span className="v6-ddock__tip">{app.label}</span>
      {app.open && <span className="v6-ddock__dot" aria-hidden="true" />}
    </>
  );
  if (app.href) return <a className="v6-ddock__app" href={app.href} aria-label={app.label}>{body}</a>;
  return (
    <button type="button" className="v6-ddock__app" aria-label={app.badge ? `${app.label}, ${app.badge} nuevos` : app.label} aria-pressed={app.open}
      onClick={app.onClick}>{body}</button>
  );
}
