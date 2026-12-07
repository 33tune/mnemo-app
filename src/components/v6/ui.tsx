"use client";
/**
 * myLand v6 (2026-12-07): the base pieces of the one visual system (styles in src/styles/v6.css).
 * Bars, «back» button, segmented control, SÍ/NO switch, grouped list, bottom sheet, slider, chips,
 * option tiles, thumbnails, swatches, empty state. Everything ≥ 44 px to the touch.
 */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { V6Icon, type V6IconName } from "./icons";

export { V6Icon, type V6IconName };

/** The top bar: left (back / secondary) · title (+ a status line) · right (the main action in blue gel). */
export function NavBar({ left, title, sub, right, safe, style }: {
  left?: React.ReactNode; title?: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; safe?: boolean; style?: React.CSSProperties;
}) {
  return (
    <header className={`v6-nav${safe ? " v6-nav--safe" : ""}`} style={style}>
      <div className="v6-nav__side">{left}</div>
      {title != null && (
        <div className="v6-nav__title">
          <span>{title}</span>
          {sub && <span className="v6-nav__sub">{sub}</span>}
        </div>
      )}
      <div className="v6-nav__side v6-nav__side--end">{right}</div>
    </header>
  );
}

export function BackButton({ label, onClick, ariaLabel }: { label: string; onClick: () => void; ariaLabel?: string }) {
  return <button type="button" className="v6-back v6-press" onClick={onClick} aria-label={ariaLabel ?? `Volver a ${label}`}>{label}</button>;
}

/** A bar button: blue gel (primary) or the secondary gel. */
export function BarButton({ primary, icon, children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; icon?: V6IconName }) {
  return (
    <button type="button" className={`v6-btn ${primary ? "v6-gel" : "v6-gel2"} v6-press${!children ? " v6-btn--icon" : ""} ${className}`} {...rest}>
      {icon && <V6Icon name={icon} size={children ? 15 : 17} stroke={2.1} />}
      {children}
    </button>
  );
}

export interface SegItem<T extends string> { id: T; label: React.ReactNode; aria?: string; icon?: V6IconName; badge?: number }
export function Segmented<T extends string>({ items, value, onChange, label, size, fill, well, tabs, style }: {
  items: SegItem<T>[]; value: T; onChange: (v: T) => void; label: string; size?: "sm" | "lg"; fill?: boolean; well?: boolean; tabs?: boolean; style?: React.CSSProperties;
}) {
  return (
    <div role={tabs ? "tablist" : "group"} aria-label={label} style={style}
      className={`v6-seg${size ? ` v6-seg--${size}` : ""}${fill ? " v6-seg--fill" : ""}${well ? " v6-seg--well" : ""}`}>
      {items.map(it => (
        <button key={it.id} type="button" role={tabs ? "tab" : undefined}
          aria-selected={tabs ? value === it.id : undefined} aria-pressed={tabs ? undefined : value === it.id}
          aria-label={it.aria} onClick={() => onChange(it.id)}>
          {it.icon && <V6Icon name={it.icon} size={15} stroke={2.1} />}
          {it.label}
          {!!it.badge && <span className="v6-badge" style={{ minWidth: 18, height: 18, fontSize: 10.5 }}>{it.badge > 99 ? "99+" : it.badge}</span>}
        </button>
      ))}
    </div>
  );
}

/** iOS 6 SÍ / NO switch. */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="v6-switch" onClick={() => onChange(!on)}>
      <span className="v6-switch__txt" aria-hidden>{on ? "SÍ" : "NO"}</span>
      <span className="v6-switch__knob" aria-hidden />
    </button>
  );
}

/** A gel icon (cells: 30 px radius 8). */
export function GelIcon({ bg, icon, size = 30, radius = 8, iconSize = 16, children }: {
  bg: string; icon?: V6IconName; size?: number; radius?: number; iconSize?: number; children?: React.ReactNode;
}) {
  return (
    <span className="v6-gicon v6-gloss" style={{ width: size, height: size, borderRadius: radius, background: bg }} aria-hidden>
      <span style={{ display: "grid" }}>{children ?? (icon && <V6Icon name={icon} size={iconSize} stroke={2.1} />)}</span>
    </span>
  );
}
export const GEL = {
  blue: "linear-gradient(180deg,#9EDBFF,#1C7FE6)",
  violet: "linear-gradient(180deg,#B9A3FF,#7A4DF0)",
  yellow: "linear-gradient(180deg,#FFE27A,#F0A21A)",
  gray: "linear-gradient(180deg,#6B7280,#374151)",
  green: "linear-gradient(180deg,#8EE07E,#2E9E3C)",
  pink: "linear-gradient(180deg,#FF8FC4,#E2367F)",
  red: "linear-gradient(180deg,#FF7A6E,#D7261B)",
  orange: "linear-gradient(180deg,#FFCB85,#EE7414)",
  teal: "linear-gradient(180deg,#8DE8E0,#1E9E95)",
} as const;

export function Group({ label, children, footer }: { label?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {label && <span className="v6-label">{label}</span>}
      <div className="v6-group">{children}</div>
      {footer && <p style={{ margin: "0 6px", font: "500 12.5px/1.4 var(--v6-font)", color: "var(--v6-ink3)" }}>{footer}</p>}
    </section>
  );
}

/** A 50 px cell: gel icon · label · value / badge / control · chevron. */
export function Cell({ icon, iconBg, label, value, badge, right, chevron, danger, onClick, href, target, ariaLabel }: {
  icon?: V6IconName; iconBg?: string; label: React.ReactNode; value?: React.ReactNode; badge?: number; right?: React.ReactNode;
  chevron?: boolean; danger?: boolean; onClick?: () => void; href?: string; target?: string; ariaLabel?: string;
}) {
  const inner = (
    <>
      {icon && <GelIcon bg={iconBg ?? GEL.blue} icon={icon} />}
      <span className="v6-cell__label">{label}</span>
      {value != null && <span className="v6-cell__value">{value}</span>}
      {!!badge && <span className="v6-badge">{badge > 99 ? "99+" : badge}</span>}
      {right}
      {chevron && <span className="v6-cell__chev"><V6Icon name="chevron-right" size={17} stroke={2.4} /></span>}
    </>
  );
  const cls = `v6-cell${danger ? " v6-cell--danger" : ""}`;
  if (href) return <a className={cls} href={href} target={target} rel={target ? "noopener noreferrer" : undefined} aria-label={ariaLabel}>{inner}</a>;
  if (onClick) return <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** A bottom sheet (radius 18, grabber, title 21/800); drag down to close (past 50 % or faster than 0.5 px/ms). */
export function Sheet({ open, onClose, title, children, z = 2147483000, label }: {
  open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; z?: number; label?: string;
}) {
  const [closing, setClosing] = useState(false);
  const [shown, setShown] = useState(open);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  useEffect(() => { if (open) { setShown(true); setClosing(false); } else if (shown) setClosing(true); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(() => { setShown(false); setClosing(false); }, 240);
    return () => window.clearTimeout(t);
  }, [closing]);
  useEffect(() => {
    if (!shown) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [shown, onClose]);
  useEffect(() => { if (shown && !closing) ref.current?.focus({ preventScroll: true }); }, [shown, closing]);
  if (!shown || typeof document === "undefined") return null;
  const down = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; const el = ref.current;
    if (!d || !el) return;
    d.dy = Math.max(0, e.clientY - d.y);
    el.style.transition = "none";
    el.style.translate = `0 ${d.dy}px`;
  };
  const up = () => {
    const d = drag.current; const el = ref.current;
    drag.current = null;
    if (!d || !el) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > el.offsetHeight * 0.5 || v > 0.5) { onClose(); return; }
    el.style.transition = "translate 280ms var(--v6-ease-spring)";
    el.style.translate = "0 0";
  };
  return createPortal(
    <div className="v6" data-mnemo-ui="" data-export-skip="" style={{ position: "fixed", inset: 0, zIndex: z }}
      onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}>
      <div className="v6-scrim" onClick={onClose} style={closing ? { opacity: 0, transition: "opacity 200ms" } : undefined} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={label ?? (typeof title === "string" ? title : undefined)} tabIndex={-1}
        className="v6-sheet" data-closing={closing || undefined} style={{ outline: "none" }}>
        <div className="v6-sheet__grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {title && <h2 className="v6-sheet__title" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{title}</h2>}
        <div className="v6-sheet__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A slider with its value in Geist Mono. */
export function Slider({ label, min, max, step = 1, value, onChange, fmt }: {
  label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; fmt?: (v: number) => string;
}) {
  const p = Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100));
  return (
    <label className="v6-slider">
      <span className="v6-slider__label">{label}</span>
      <input type="range" className="v6-range" min={min} max={max} step={step} value={value} aria-label={label}
        style={{ ["--p" as string]: `${p}%` }} onChange={e => onChange(Number(e.target.value))} />
      <span className="v6-slider__value" data-no-i18n="">{fmt ? fmt(value) : Math.round(value)}</span>
    </label>
  );
}

export function Chip({ on, onClick, children, sm, aria }: { on?: boolean; onClick: () => void; children: React.ReactNode; sm?: boolean; aria?: string }) {
  return <button type="button" className={`v6-chip v6-press${sm ? " v6-chip--sm" : ""}`} aria-pressed={!!on} aria-label={aria} onClick={onClick}>{children}</button>;
}

/** A 52 px option with its 11.5 px label (editor sub-options). */
export function Opt({ label, on, onClick, children, aria, big, dashed, dot, gear, onGear }: {
  label?: string; on?: boolean; onClick: () => void; children: React.ReactNode; aria?: string; big?: boolean; dashed?: boolean; dot?: boolean;
  /** An effect that is on: the gear opens its settings. */
  gear?: boolean; onGear?: () => void;
}) {
  return (
    <button type="button" className="v6-opt v6-press" aria-pressed={on === undefined ? undefined : on} aria-label={aria ?? label} onClick={onClick}
      data-big={big || undefined} data-dashed={dashed || undefined}>
      <span className="v6-opt__tile">
        {children}
        {dot && <span className="v6-opt__dot" aria-hidden />}
        {gear && (
          <span className="v6-opt__gear" role="button" tabIndex={-1} aria-label={`Ajustes de ${label ?? ""}`}
            onClick={e => { e.stopPropagation(); onGear?.(); }}>
            <V6Icon name="sliders" size={11} stroke={2.6} />
          </span>
        )}
      </span>
      {label && <span className="v6-opt__label">{label}</span>}
    </button>
  );
}

/** A visual choice: 84×66 thumbnail, radius 12, blue ring on the chosen one. */
export function Thumb({ label, on, onClick, children, bg, sm, lock }: {
  label: string; on?: boolean; onClick: () => void; children?: React.ReactNode; bg?: string; sm?: boolean; lock?: boolean;
}) {
  return (
    <button type="button" className="v6-thumb v6-press" aria-pressed={!!on} onClick={onClick} data-sm={sm || undefined}>
      <span className="v6-thumb__img" style={bg ? { background: bg } : undefined}>
        {children}
        {lock && <span className="v6-gel" style={{ position: "absolute", right: 5, top: 5, width: 20, height: 20, borderRadius: 10, display: "grid", placeItems: "center" }}><V6Icon name="lock" size={11} stroke={2.6} /></span>}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function Swatches({ colors, value, onPick, label, auto, onAuto, lg }: {
  colors: readonly string[]; value?: string | null; onPick: (c: string) => void; label: string; auto?: boolean; onAuto?: () => void; lg?: boolean;
}) {
  const v = (value ?? "").toLowerCase();
  return (
    <div className="v6-swatches" role="group" aria-label={label}>
      {onAuto && <button type="button" className="v6-swatch v6-swatch--auto" aria-pressed={!!auto} onClick={onAuto}>Auto</button>}
      {colors.map(c => (
        <button key={c} type="button" className={`v6-swatch${lg ? " v6-swatch--lg" : ""}`} aria-pressed={!auto && v === c.toLowerCase()} aria-label={`Color ${c}`}
          style={{ background: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

/** Empty state: one gel icon, a title, a line and (at most) one button. */
export function Empty({ icon, bg = GEL.blue, title, text, action }: { icon: V6IconName; bg?: string; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="v6-empty">
      <span className="v6-empty__icon v6-gicon v6-gloss" style={{ background: bg, width: 56, height: 56, borderRadius: 16 }} aria-hidden>
        <span style={{ display: "grid" }}><V6Icon name={icon} size={26} stroke={2} /></span>
      </span>
      <p className="v6-empty__title">{title}</p>
      {text && <p className="v6-empty__text">{text}</p>}
      {action}
    </div>
  );
}

/** An error strip in context, with «Reintentar». */
export function ErrorStrip({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="v6-error" role="alert">
      <span style={{ flex: 1 }}>{text}</span>
      {onRetry && <button type="button" className="v6-btn v6-gel3 v6-press" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

/** Blue gel built from any color (the wall's controls take the owner's accent). */
export function gelOf(hex: string): { background: string; boxShadow: string; color: string; textShadow: string } {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return { background: "var(--v6-gel)", boxShadow: "var(--v6-gel-edge)", color: "#fff", textShadow: "var(--v6-gel-text)" };
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (t: number, to: number) => `rgb(${Math.round(r + (to - r) * t)},${Math.round(g + (to - g) * t)},${Math.round(b + (to - b) * t)})`;
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const ink = luma > 0.68 ? "#16141C" : "#FFFFFF";
  return {
    background: `linear-gradient(180deg, ${mix(0.55, 255)} 0%, ${mix(0.12, 255)} 48%, ${mix(0, 0)} 52%, ${mix(0.12, 255)} 100%)`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.55), 0 0 0 0.5px ${mix(0.55, 0)}`,
    color: ink,
    textShadow: ink === "#FFFFFF" ? `0 -1px 0 ${mix(0.5, 0)}` : "0 1px 0 rgba(255,255,255,0.5)",
  };
}
