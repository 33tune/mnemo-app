"use client";
/**
 * MyLand OS — chips para filtros y opciones (de una o de varias). Elegido = blanco + tilde (no solo color) y
 * aria-pressed. `MlChips` los agrupa: con `scroll`, en mobile se desplazan de costado con un fundido en el borde
 * y desde 900 px pasan a varias líneas.
 */
import React from "react";
import { Icon } from "@/ui/icons";
import SideScroll from "@/components/ui/SideScroll";

export type MlChipProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> & {
  pressed: boolean;
  /** Tilde al estar elegido (por defecto sí, para no depender solo del color). */
  check?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
};

export function MlChip({ pressed, check = true, className, children, type = "button", ref, ...rest }: MlChipProps) {
  return (
    <button ref={ref} type={type} aria-pressed={pressed} className={["ml-chip", className].filter(Boolean).join(" ")} {...rest}>
      {pressed && check ? <span className="ml-chip__check" aria-hidden="true"><Icon name="check" size={14} /></span> : null}
      {children}
    </button>
  );
}

export type MlChipsProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Una sola fila desplazable en mobile (filtros de Explorar, etc.). */
  scroll?: boolean;
  /** Nombre del grupo para lectores de pantalla. */
  "aria-label": string;
};

export function MlChips({ scroll, className, children, ...rest }: MlChipsProps) {
  if (scroll) return <SideScroll role="group" className={["ml-chips ml-chips--scroll", className].filter(Boolean).join(" ")} {...rest}>{children}</SideScroll>;
  return <div role="group" className={["ml-chips", className].filter(Boolean).join(" ")} {...rest}>{children}</div>;
}
