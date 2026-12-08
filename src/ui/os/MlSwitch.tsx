"use client";
/**
 * MyLand OS — interruptor. Muestra un estado y se aplica en el momento (sin botón Guardar). Es una fila entera
 * tocable de 48 px con su etiqueta visible: role=switch + aria-checked, y la etiqueta es el nombre accesible.
 */
import React, { useId } from "react";

export type MlSwitchProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "role" | "children"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  /** Texto de ayuda debajo de la etiqueta (se lee como descripción). */
  description?: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
};

export function MlSwitch({ checked, onChange, label, description, className, disabled, type = "button", ref, ...rest }: MlSwitchProps) {
  const id = useId();
  return (
    <button
      ref={ref}
      type={type}
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-l`}
      aria-describedby={description ? `${id}-d` : undefined}
      disabled={disabled}
      className={["ml-switch", className].filter(Boolean).join(" ")}
      onClick={() => onChange(!checked)}
      {...rest}
    >
      <span className="ml-switch__text">
        <span id={`${id}-l`} className="ml-switch__label">{label}</span>
        {description ? <span id={`${id}-d`} className="ml-switch__desc">{description}</span> : null}
      </span>
      <span className="ml-switch__track" aria-hidden="true"><span className="ml-switch__knob" /></span>
    </button>
  );
}
