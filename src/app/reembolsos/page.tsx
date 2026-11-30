import type { Metadata } from "next";
import { LEGAL, LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Política de reembolsos — myLand" };

export default function Reembolsos() {
  return (
    <LegalPage title="Política de reembolsos">
      <p>
        Queremos que pagues solo si myLand Pro te sirve. Esta política aplica a myLand Pro y myLand Fundador. Los pagos los
        procesa <b>Paddle.com</b>, nuestro revendedor oficial (Merchant of Record), que es quien hace las devoluciones.
      </p>

      <h2>Garantía de 14 días</h2>
      <p>
        Si no te convence, puedes pedir el reembolso completo dentro de los <b>14 días</b> desde tu primer pago de
        cualquiera de los dos planes. No te preguntamos por qué.
      </p>

      <h2>Renovaciones</h2>
      <p>
        Cada renovación mensual también se puede reembolsar si la pides dentro de los 14 días desde ese cobro y no usaste
        el servicio de forma abusiva (por ejemplo, pedir un reembolso todos los meses).
      </p>

      <h2>Cómo pedirlo</h2>
      <ul>
        <li>Desde el link del mail de compra de Paddle, o en <a href="https://paddle.net" target="_blank" rel="noopener noreferrer">paddle.net</a> (buscas tu compra con tu email).</li>
        <li>O escribiéndonos a <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> con el email con el que pagaste.</li>
      </ul>
      <p>
        El reembolso vuelve al mismo medio de pago. Según el banco puede tardar entre 5 y 10 días hábiles en verse.
        Al reembolsarse un pago, la suscripción se cancela y las funciones Pro se desactivan.
      </p>

      <h2>Cancelar sin reembolso</h2>
      <p>
        Puedes cancelar cuando quieras desde <a href="/pro">{LEGAL.site}/pro</a>. No se te vuelve a cobrar y conservas Pro
        hasta el final del mes que ya pagaste.
      </p>

      <h2>Tus derechos</h2>
      <p>Esta política no limita los derechos que te dé la ley de defensa del consumidor de tu país.</p>
    </LegalPage>
  );
}
