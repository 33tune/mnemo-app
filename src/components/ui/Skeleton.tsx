"use client";
import React from "react";

/** Carga (2026-12-09): siluetas con brillo que pasa, con la forma de lo que va a aparecer.
 * Clase base `ml-skel` (myland-os.css); `tint` = color de la tinta en muros con su propio color. */

export function SkelPost({ tint, bubble = 1 }: { tint?: string; bubble?: number }) {
  const st = tint ? ({ ["--skel-ink" as string]: tint } as React.CSSProperties) : undefined;
  return (
    <div className="ml-skelpost" aria-hidden style={st}>
      <span className="ml-skel ml-skelpost__pfp" />
      <div className="ml-skelpost__main">
        <span className="ml-skel ml-skelpost__name" />
        <span className="ml-skel ml-skelpost__bubble" style={{ width: `${[78, 56, 88][bubble % 3]}%`, height: [40, 58, 40][bubble % 3] }} />
        <span className="ml-skelpost__acts"><span className="ml-skel" /><span className="ml-skel" /></span>
      </div>
    </div>
  );
}

export function SkelPosts({ n = 3, tint, boxed }: { n?: number; tint?: string; boxed?: boolean }) {
  return (
    <div role="status" aria-label="Cargando" style={{ display: "grid", gap: boxed ? 12 : 4 }}>
      {Array.from({ length: n }, (_, i) => boxed
        ? <div key={i} className="gf-group" style={{ padding: "12px 14px" }}><SkelPost bubble={i} tint={tint} /></div>
        : <SkelPost key={i} bubble={i} tint={tint} />)}
    </div>
  );
}

/** Una card de Explorar / Descubrir: la foto y la pastilla del @ abajo. */
export function SkelCard({ radius = 14 }: { radius?: number }) {
  return (
    <div className="ml-skelcard" aria-hidden style={{ borderRadius: radius }}>
      <span className="ml-skel ml-skelcard__img" style={{ borderRadius: radius }} />
      <span className="ml-skelcard__tag"><span className="ml-skel" /></span>
    </div>
  );
}

/** Una sala en la lista: el ícono, el tema y quiénes están. */
export function SkelRoom() {
  return (
    <div className="ml-skelroom" aria-hidden>
      <span className="ml-skel ml-skelroom__ic" />
      <div className="ml-skelroom__main">
        <span className="ml-skel" style={{ width: "46%", height: 13 }} />
        <span className="ml-skel" style={{ width: "78%", height: 11 }} />
        <span className="ml-skelroom__ppl">{[0, 1, 2].map(i => <span key={i} className="ml-skel" />)}</span>
      </div>
    </div>
  );
}

/** «Cargando más» al final de una lista: tres puntos que laten. */
export function SkelMore() {
  return <div role="status" aria-label="Cargando" className="ml-skelmore"><span /><span /><span /></div>;
}
