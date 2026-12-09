"use client";
/**
 * Fila «DISEÑOS» del escritor (2026-12-09): los diseños guardados como chips (un toque lo pone), «Ver todos» (panel
 * en la compu, hoja en el celular: Mis diseños + Diseñar nuevo · Plantillas) y «Diseñar» (abre la pantalla).
 * Gratis: sus 2 diseños (letra, colores, tamaño, animación). Pro: sus presets y las plantillas de caja.
 */
import React, { useRef, useState } from "react";
import { useMyPro, saveMyProPrefs, type PostLook } from "@/lib/pro";
import { usePostStyle, useFreeDesigns, useMe } from "@/hooks/useWall";
import { designChoices, activeChoiceId, FREE_DESIGNS_MAX, type DesignChoice } from "@/lib/postDesign";
import { resolvePostStyle, postFontFamily, type PostStyle } from "@/lib/wall";
import { BOX_TEMPLATES, lookSwatch } from "@/components/pro/Look";
import { LookSample, Popover } from "@/components/pro/DesignPicker";
import { MlSheet } from "@/ui/os/MlSheet";
import { Icon } from "@/ui/icons";
import { usePhoneLayout, type DesignerSeed } from "./PostDesigner";

const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };

export default function DesignRow({ text, onDesign, onBusy }: {
  text: string;
  /** Abrir «Diseñar post» con este diseño cargado (null = con lo que está puesto). */
  onDesign: (seed: DesignerSeed | null) => void;
  onBusy?: (b: boolean) => void;
}) {
  const pro = useMyPro();
  const isPro = !!pro;
  const prefs = pro?.prefs;
  const ps = usePostStyle();
  const fd = useFreeDesigns();
  const me = useMe();
  const phone = usePhoneLayout();
  const [all, setAll] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const { mine, templates } = designChoices({ isPro, prefs, free: fd.designs, templates: BOX_TEMPLATES });
  const active = activeChoiceId({ isPro, prefs, free: fd.designs, style: ps.style });

  const pick = async (c: DesignChoice) => {
    setAll(false);
    if (c.kind === "plain") {
      ps.setStyle({});
      if (pro) { onBusy?.(true); await saveMyProPrefs({ ...pro.prefs, plain: true }); onBusy?.(false); }
      return;
    }
    if (c.kind === "free") { ps.setStyle(c.style); return; }
    if (!pro) { onDesign({ look: c.look, style: c.kind === "pro" && Object.keys(c.style).length ? c.style : ps.style }); return; }
    if (c.kind === "pro") {
      if (Object.keys(c.style).length) ps.setStyle(c.style);
      onBusy?.(true);
      await saveMyProPrefs({ ...pro.prefs, plain: undefined, active: c.id.slice(2), look: c.look });
      onBusy?.(false);
      return;
    }
    onBusy?.(true);
    await saveMyProPrefs({ ...pro.prefs, plain: undefined, active: undefined, look: { ...strip(pro.prefs.look), frame: c.look.frame, theme: undefined, card: undefined } });
    onBusy?.(false);
  };
  const removeFree = (id: string) => { fd.save(fd.designs.filter(d => `f:${d.id}` !== id)).then(() => undefined); };
  const removePreset = (id: string) => {
    if (!pro) return;
    const pid = id.slice(2);
    saveMyProPrefs({ ...pro.prefs, presets: (pro.prefs.presets ?? []).filter(p => p.id !== pid), active: pro.prefs.active === pid ? undefined : pro.prefs.active }).then(() => undefined);
  };

  const sample = text.trim().slice(0, 40);
  const handle = me?.handle ?? "tu";
  const grid = (list: DesignChoice[], extra?: React.ReactNode) => (
    <div className="ml-pdr__grid">
      {list.map(c => (
        <div key={c.id} className="ml-pdr__cell">
          <button type="button" className="ml-pd__tile" aria-pressed={active === c.id} aria-label={c.pro && !isPro ? `${c.name} (Pro)` : c.name} onClick={() => pick(c)}>
            <span className="ml-pdr__pic">
              {c.kind === "plain" ? <span className="ml-pd__none" style={{ fontSize: 13 }}>Normal</span>
                : <LookSample look={c.look} text={sample} style={c.kind === "template" ? ps.style : c.style} handle={handle} compact />}
            </span>
            <span className="ml-pd__tilelbl">{c.pro && !isPro && <Icon name="lock" size={10} />} {c.name}</span>
          </button>
          {(c.kind === "free" || (c.kind === "pro" && isPro)) && (
            <button type="button" className="ml-pd__pen ml-pd__pen--abs ml-pdr__del" aria-label={`Borrar ${c.name}`} title="Borrar"
              onClick={() => (c.kind === "free" ? removeFree(c.id) : removePreset(c.id))}><Icon name="trash" size={12} /></button>
          )}
        </div>
      ))}
      {extra}
    </div>
  );
  const picker = (
    <div className={phone ? "ml ml-pdr__picker" : "ml ml-pdr__picker ml-pdr__picker--pop"}>
      <div className="ml-pd__lbl">MIS DISEÑOS {!isPro && <span style={{ opacity: .7 }}>· {fd.designs.length}/{FREE_DESIGNS_MAX} gratis</span>}</div>
      {grid(mine, (
        <div className="ml-pdr__cell">
          <button type="button" className="ml-pd__tile ml-pdr__newtile" onClick={() => { setAll(false); onDesign(null); }}>
            <span className="ml-pdr__pic"><Icon name="plus" size={20} /></span>
            <span className="ml-pd__tilelbl">Diseñar nuevo</span>
          </button>
        </div>
      ))}
      <div className="ml-pd__lbl" style={{ marginTop: 14 }}>PLANTILLAS {!isPro && <span className="ml-pd__tag ml-pd__tag--pro">PRO</span>}</div>
      {grid(templates)}
    </div>
  );

  const chipLook = (c: DesignChoice): React.CSSProperties => {
    const s = resolvePostStyle(c.style as PostStyle);
    return c.kind === "plain" ? {} : { ...lookSwatch(Object.keys(c.look).length ? c.look : undefined), color: s.color, fontFamily: postFontFamily(s.font),
      ...(Object.keys(c.look).length ? null : { background: s.bg }) };
  };

  return (
    <div className="ml-pdr" role="group" aria-label="Diseños">
      <span className="ml-pdr__label" aria-hidden>DISEÑOS</span>
      <div className="ml-pdr__chips">
        {mine.map(c => (
          <button key={c.id} type="button" className="ml-pdr__chip" aria-pressed={active === c.id} onClick={() => pick(c)} title={c.name}>
            <span className="ml-pdr__sw" aria-hidden style={chipLook(c)}>{c.kind === "plain" ? "" : "Aa"}</span>
            <span className="ml-pdr__name">{c.name}</span>
            {c.pro && !isPro && <Icon name="lock" size={10} />}
          </button>
        ))}
        <button ref={more} type="button" className="ml-pdr__chip ml-pdr__chip--more" aria-expanded={all} aria-haspopup="dialog" onClick={() => setAll(o => !o)}>Ver todos</button>
      </div>
      <button type="button" className="ml-pdr__design" onClick={() => onDesign(null)}><Icon name="palette" size={15} /> Diseñar</button>
      {all && (phone
        ? <MlSheet open onClose={() => setAll(false)} title="Diseños" detents={[0.62, 0.92]}>{picker}</MlSheet>
        : <Popover anchor={more.current} onClose={() => setAll(false)} width={460}>{picker}</Popover>)}
    </div>
  );
}
