"use client";
/**
 * MyLand OS — botón. Un solo primario por vista (blanco, texto oscuro; se invierte en tema claro), secundario de
 * vidrio, terciario solo texto y "borrar" con texto rojo. Siempre píldora. Tamaños 32 (barras de desktop, área
 * táctil de 44 igual) · 44 (por defecto) · 52 (acción principal en mobile).
 *
 * Solo ícono: pasar `icon` sin `children` y `aria-label` (obligatorio en ese caso: lo exige el tipo).
 * Cargando: muestra el giro, anuncia "Cargando…" y no acepta clics, pero sigue en el orden del Tab.
 */
import React from "react";
import { Icon, type IconName } from "@/ui/icons";

export type MlButtonVariant = "primary" | "secondary" | "tertiary" | "danger";
export type MlButtonSize = "sm" | "md" | "lg";

type Base = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: MlButtonVariant;
  size?: MlButtonSize;
  /** Ancho completo (botón principal dentro de una hoja). */
  block?: boolean;
  loading?: boolean;
  icon?: IconName;
  ref?: React.Ref<HTMLButtonElement>;
};
type WithText = Base & { children: React.ReactNode };
type IconOnly = Base & { children?: undefined; icon: IconName; "aria-label": string };
export type MlButtonProps = WithText | IconOnly;

const ICON_PX: Record<MlButtonSize, number> = { sm: 16, md: 18, lg: 20 };

export function MlButton({
  variant = "secondary", size = "md", block, loading, icon, children, className, disabled, onClick, type = "button", ref, ...rest
}: MlButtonProps) {
  const iconOnly = children === undefined || children === null;
  const cls = [
    "ml-btn", `ml-btn--${variant}`, size !== "md" && `ml-btn--${size}`, block && "ml-btn--block", iconOnly && "ml-btn--icon", className,
  ].filter(Boolean).join(" ");
  return (
    <button
      ref={ref}
      type={type}
      className={cls}
      disabled={disabled}
      // Cargando: aria-disabled (no `disabled`) para que el foco no se pierda mientras guarda.
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? e => e.preventDefault() : onClick}
      {...rest}
    >
      {loading ? <span className="ml-btn__spin" aria-hidden="true" /> : icon ? <Icon name={icon} size={ICON_PX[size]} /> : null}
      {iconOnly ? null : children}
      {loading ? <span className="ml-sr-only">Cargando…</span> : null}
    </button>
  );
}
