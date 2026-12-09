"use client";
/**
 * /dev/os — todos los componentes de la Etapa 1 funcionando, con sus estados, en tema oscuro y claro; y el shell de la Etapa 2.
 * El selector de tema usa el mismo interruptor de la app (useEditorTheme): en localhost solo cambia el de localhost.
 */
import React, { useState } from "react";
import { useEditorTheme } from "@/lib/useEditorTheme";
import {
  MlButton, MlSegmented, MlChip, MlChips, MlSwitch, MlSheet, MlWindow, useMlWindows, MlToastProvider, useMlToast,
} from "@/ui/os";
import { ShellDemo } from "./ShellDemo";
import { StudioDemo } from "./StudioDemo";
import { DeskStudioDemo } from "./DeskStudioDemo";
import { SocialDemo } from "./SocialDemo";

export default function OsPlayground() {
  return (
    <MlToastProvider>
      <Playground />
    </MlToastProvider>
  );
}

const S: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "var(--ml-bg)", padding: "var(--ml-s8) var(--ml-s6) 120px" },
  wrap: { maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", gap: "var(--ml-s8)" },
  head: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--ml-s5)" },
  card: { background: "var(--ml-panel)", borderRadius: "var(--ml-r-lg)", boxShadow: "var(--ml-e1)", padding: "var(--ml-s7)", display: "flex", flexDirection: "column", gap: "var(--ml-s6)" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--ml-s5)" },
  h1: { margin: 0, font: "var(--ml-t-title1)" },
  h2: { margin: 0, font: "var(--ml-t-title2)" },
  label: { font: "var(--ml-t-label)", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--ml-ink-3)" },
  note: { margin: 0, font: "var(--ml-t-foot)", color: "var(--ml-ink-2)" },
  panel: { padding: "var(--ml-s5) var(--ml-s6)", borderRadius: "var(--ml-r-md)", background: "var(--ml-panel-2)", font: "var(--ml-t-callout)" },
};

const SOCIAL = [{ value: "feed", label: "Feed" }, { value: "explore", label: "Explorar" }, { value: "rooms", label: "Salas" }] as const;
const ORDER = ["Para ti", "Nuevas", "Más visitadas", "En vivo", "Con holo"];
const FILTERS = ["Todas", "Con lugar", "Por terminar"];

function Playground() {
  const [theme, setTheme] = useEditorTheme();
  const light = theme === "light" || theme === "limeLight" || theme === "og";
  const toast = useMlToast();

  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<(typeof SOCIAL)[number]["value"]>("feed");
  const [two, setTwo] = useState<"card" | "muro">("card");
  const [order, setOrder] = useState("Para ti");
  const [filters, setFilters] = useState<string[]>(["Todas"]);
  const [player, setPlayer] = useState(true);
  const [pets, setPets] = useState(false);
  const [sheet, setSheet] = useState<null | "edit" | "modal">(null);
  const [detail, setDetail] = useState(false);
  const wins = useMlWindows(3);

  const fakeSave = () => {
    setSaving(true);
    window.setTimeout(() => { setSaving(false); toast.show({ text: "Guardado", tone: "ok" }); }, 1200);
  };

  return (
    <main className="ml" style={S.page}>
      <div style={S.wrap}>
        <header style={S.head}>
          <div>
            <span style={S.label}>MyLand OS · Etapas 1 y 2 · solo desarrollo</span>
            <h1 style={S.h1}>Componentes base</h1>
          </div>
          <MlSegmented
            aria-label="Tema"
            options={[{ value: "dark", label: "Oscuro" }, { value: "light", label: "Claro" }]}
            value={light ? "light" : "dark"}
            onChange={v => setTheme(v === "light" ? "limeLight" : "limeDark")}
          />
        </header>

        {/* ── Botones ── */}
        <section style={S.card} aria-labelledby="sec-btn">
          <h2 id="sec-btn" style={S.h2}>Botones</h2>
          <p style={S.note}>Uno solo primario por vista. Apretá «Guardar» para ver el estado cargando y el aviso.</p>
          <div style={S.row}>
            <MlButton variant="primary" loading={saving} onClick={fakeSave}>{saving ? "Guardando…" : "Guardar"}</MlButton>
            <MlButton variant="secondary">Secundario</MlButton>
            <MlButton variant="tertiary">Terciario</MlButton>
            <MlButton variant="danger" icon="trash" onClick={() => toast.show({
              text: "Borraste «Estrella cromada»", tone: "warn",
              action: { label: "Deshacer", onClick: () => toast.show({ text: "Volvió «Estrella cromada»", tone: "ok" }) },
            })}>Borrar</MlButton>
            <MlButton variant="tertiary" icon="undo" aria-label="Deshacer" />
            <MlButton variant="secondary" icon="share" aria-label="Compartir" />
          </div>
          <span style={S.label}>Tamaños · 32 · 44 · 52</span>
          <div style={S.row}>
            <MlButton size="sm" variant="secondary">Chico</MlButton>
            <MlButton variant="secondary">Normal</MlButton>
            <MlButton size="lg" variant="primary">Publicar</MlButton>
            <MlButton size="sm" variant="tertiary" icon="more" aria-label="Más opciones" />
          </div>
          <span style={S.label}>Desactivados</span>
          <div style={S.row}>
            <MlButton variant="primary" disabled>Publicar</MlButton>
            <MlButton variant="secondary" disabled>Secundario</MlButton>
            <MlButton variant="danger" disabled>Borrar</MlButton>
          </div>
          <div style={{ maxWidth: 360 }}><MlButton variant="primary" size="lg" block>Ancho completo (en una hoja)</MlButton></div>
        </section>

        {/* ── Segmentado ── */}
        <section style={S.card} aria-labelledby="sec-seg">
          <h2 id="sec-seg" style={S.h2}>Segmentado</h2>
          <p style={S.note}>Con Tab llegás a la opción elegida; con ← → cambiás. De 2 a 4 opciones del mismo ancho.</p>
          <div style={{ maxWidth: 420 }}>
            <MlSegmented aria-label="Vista de Social" options={SOCIAL} value={view} onChange={setView} panelId={v => `panel-${v}`} />
          </div>
          {SOCIAL.map(o => (
            <div key={o.value} id={`panel-${o.value}`} role="tabpanel" hidden={o.value !== view} style={S.panel}>
              Vista elegida: {o.label}
            </div>
          ))}
          <div style={{ maxWidth: 260 }}>
            <MlSegmented aria-label="Cara de la card" options={[{ value: "card", label: "Card" }, { value: "muro", label: "Muro" }]} value={two} onChange={setTwo} />
          </div>
        </section>

        {/* ── Chips ── */}
        <section style={S.card} aria-labelledby="sec-chips">
          <h2 id="sec-chips" style={S.h2}>Chips</h2>
          <span style={S.label}>De una opción · se desplazan de costado en el celular</span>
          <MlChips scroll aria-label="Orden">
            {ORDER.map(o => <MlChip key={o} pressed={order === o} onClick={() => setOrder(o)}>{o}</MlChip>)}
          </MlChips>
          <span style={S.label}>De varias</span>
          <MlChips aria-label="Filtros de salas">
            {FILTERS.map(f => (
              <MlChip key={f} pressed={filters.includes(f)} onClick={() => setFilters(cur => cur.includes(f) ? cur.filter(x => x !== f) : [...cur, f])}>{f}</MlChip>
            ))}
            <MlChip pressed={false} disabled>Desactivado</MlChip>
          </MlChips>
        </section>

        {/* ── Interruptor ── */}
        <section style={S.card} aria-labelledby="sec-sw">
          <h2 id="sec-sw" style={S.h2}>Interruptor</h2>
          <div style={{ maxWidth: 480 }}>
            <MlSwitch checked={player} onChange={setPlayer} label="Mostrar el reproductor en mi sala" />
            <MlSwitch checked={pets} onChange={setPets} label="Mascotas de la sala" description="Pasean por tu sala; un toque manda una a ese punto." />
            <MlSwitch checked={false} onChange={() => {}} label="Desactivado" disabled />
          </div>
        </section>

        {/* ── Hoja ── */}
        <section style={S.card} aria-labelledby="sec-sheet">
          <h2 id="sec-sheet" style={S.h2}>Hoja inferior</h2>
          <p style={S.note}>Arrastrala desde el asa o el título (sigue al dedo), tocá el asa para cambiar de altura, bajala desde la mínima para cerrar, o Esc.</p>
          <div style={S.row}>
            <MlButton variant="secondary" onClick={() => { setDetail(false); setSheet("edit"); }}>Abrir hoja (editor)</MlButton>
            <MlButton variant="secondary" onClick={() => setSheet("modal")}>Abrir hoja modal</MlButton>
          </div>
        </section>

        {/* ── Ventanas ── */}
        <section style={S.card} aria-labelledby="sec-win">
          <h2 id="sec-win" style={S.h2}>Ventanas</h2>
          <p style={S.note}>Para compu y tablet apaisada. Abrí varias: un clic trae una al frente, se mueven desde la barra y Esc cierra la de adelante (máx. 3 en esta prueba).</p>
          <div style={S.row}>
            <MlButton variant="secondary" onClick={() => wins.open("rep")}>Reproductor (S)</MlButton>
            <MlButton variant="secondary" onClick={() => wins.open("avisos")}>Avisos (M)</MlButton>
            <MlButton variant="secondary" onClick={() => wins.open("social")}>Social (L)</MlButton>
            <MlButton variant="secondary" onClick={() => wins.open("prev")}>Vista previa (XL)</MlButton>
          </div>
        </section>

        {/* ── Toast ── */}
        <section style={S.card} aria-labelledby="sec-toast">
          <h2 id="sec-toast" style={S.h2}>Avisos temporales</h2>
          <p style={S.note}>Celular: arriba. Compu: abajo, sobre el Dock. 2,4 s (6 s con acción); se pausa con el mouse encima.</p>
          <div style={S.row}>
            <MlButton variant="secondary" onClick={() => toast.show({ text: "Guardado", tone: "ok" })}>Guardado</MlButton>
            <MlButton variant="secondary" onClick={() => toast.show({
              text: "Borraste un sticker", tone: "warn", action: { label: "Deshacer", onClick: () => toast.show({ text: "Sticker de vuelta", tone: "ok" }) },
            })}>Borré un sticker</MlButton>
            <MlButton variant="secondary" onClick={() => toast.show({
              text: "No se pudo subir: pesa más de 8 MB", tone: "error", action: { label: "Elegir otra", onClick: () => {} },
            })}>Error al subir</MlButton>
          </div>
        </section>

        {/* ── Etapa 2: shell ── */}
        <section style={S.card} aria-labelledby="sec-shell">
          <h2 id="sec-shell" style={S.h2}>Shell (Etapa 2)</h2>
          <p style={S.note}>Dock del celular (mantener apretado Social o Vos), Inicio, Vos; barra de menú (teclado: ← → ↑ ↓ Esc) y Dock de la compu con sus atajos. Datos de prueba.</p>
          <ShellDemo />
        </section>

        {/* ── Etapa 3a: Estudio del celular ── */}
        <section style={S.card} aria-labelledby="sec-studio">
          <h2 id="sec-studio" style={S.h2}>Estudio del celular (Etapa 3a)</h2>
          <p style={S.note}>Barra Card/Muro/Sala, Dock de apps, ventanas reales (herramientas rápidas y Ajustes finos), Mi card, pastilla (tocar una parte) y «¿Cuál de estos?» (clic derecho en una parte). Card de prueba en memoria.</p>
          <StudioDemo />
        </section>

        {/* ── Etapa 3b: editor de la compu ── */}
        <section style={S.card} aria-labelledby="sec-desk-studio">
          <h2 id="sec-desk-studio" style={S.h2}>Editor de la compu (Etapa 3b)</h2>
          <p style={S.note}>Barra de menú del editor, Mi card fija (desde 1340 px; más angosto se abre desde el Dock), inspector real con pestañas de carpeta, Dock con atajos y clic derecho en una parte. Card de prueba en memoria.</p>
          <DeskStudioDemo />
        </section>

        {/* ── Etapa 4a: Social unificado ── */}
        <section style={S.card} aria-labelledby="sec-social">
          <h2 id="sec-social" style={S.h2}>Social unificado (Etapa 4a)</h2>
          <p style={S.note}>Compu: una ventana con Feed · Explorar · Salas, campana y Descubrir en columna. Celular: Descubrir en tira arriba del Feed. Sin sesión el Feed pide iniciar sesión.</p>
          <SocialDemo />
        </section>
      </div>

      <MlSheet
        open={sheet === "edit"}
        onClose={() => setSheet(null)}
        title={detail ? "Forma" : "Foto"}
        onBack={detail ? () => setDetail(false) : undefined}
      >
        {detail ? (
          <MlChips aria-label="Forma de la foto">
            {["Círculo", "Redondeada", "Cuadrada"].map((f, i) => <MlChip key={f} pressed={i === 0}>{f}</MlChip>)}
          </MlChips>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--ml-s4)" }}>
            <MlButton variant="secondary" block onClick={() => setDetail(true)}>Forma ›</MlButton>
            <MlSwitch checked={player} onChange={setPlayer} label="Mostrar el reproductor en mi sala" />
            {Array.from({ length: 10 }, (_, i) => <div key={i} style={S.panel}>Opción {i + 1}</div>)}
          </div>
        )}
      </MlSheet>

      <MlSheet open={sheet === "modal"} onClose={() => setSheet(null)} title="Compartir" modal detents={[0.4, 0.88]} initialDetent={0}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--ml-s4)" }}>
          <MlButton variant="primary" size="lg" block onClick={() => toast.show({ text: "Link copiado", tone: "ok" })}>Copiar link</MlButton>
          <MlButton variant="secondary" size="lg" block>Compartir como historia</MlButton>
          <MlButton variant="secondary" size="lg" block>Ver mi perfil público</MlButton>
        </div>
      </MlSheet>

      {wins.isOpen("rep") && (
        <MlWindow title="Reproductor" size="s" x={40} y={90} origin="50% 140%" {...wins.windowProps("rep")}>
          <MlSwitch checked={player} onChange={setPlayer} label="Mostrar en mi sala" />
        </MlWindow>
      )}
      {wins.isOpen("avisos") && (
        <MlWindow title="Avisos" size="m" x={120} y={140} {...wins.windowProps("avisos")}>
          <p style={S.note}>Acá va la lista de avisos (etapa 2).</p>
        </MlWindow>
      )}
      {wins.isOpen("social") && (
        <MlWindow title="Social" size="l" x={220} y={110} height={420} {...wins.windowProps("social")}>
          <MlSegmented aria-label="Vista de Social" options={SOCIAL} value={view} onChange={setView} />
        </MlWindow>
      )}
      {wins.isOpen("prev") && (
        <MlWindow title="Vista previa" size="xl" x={160} y={70} height={360} {...wins.windowProps("prev")}>
          <p style={S.note}>Ventana XL (720 px).</p>
        </MlWindow>
      )}
    </main>
  );
}
