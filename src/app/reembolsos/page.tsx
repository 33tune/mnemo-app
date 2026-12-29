import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { LEGAL } from "@/lib/legal";
import { CREEM_LIVE } from "@/lib/payProvider";

export const metadata: Metadata = { title: "Política de reembolsos / Refund Policy — myLand" };

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
const paddleNet = <a href="https://paddle.net" target="_blank" rel="noopener noreferrer">paddle.net</a>;

/** Con Creem (NEXT_PUBLIC_PAYMENTS=creem_live): compras nuevas = Creem; las de Paddle siguen con Paddle. */
const CREEM_ES = (
  <>
    <p>
      Queremos que pagues solo si myLand te sirve. Esta política aplica a myLand Premium, myLand Pro y myLand Fundador. Las compras nuevas
      las procesa <b>Creem</b>, nuestro revendedor oficial (Merchant of Record), que es quien hace las devoluciones. Las
      compras hechas antes con <b>Paddle.com</b> (incluido el plan mensual Fundador de antes) siguen con Paddle: su reembolso se pide desde
      el correo de Paddle o en {paddleNet}.
    </p>
    <h2>Garantía de 14 días</h2>
    <p>
      Si no te convence, puedes pedir el reembolso completo dentro de los <b>14 días</b> desde tu compra. No te preguntamos
      por qué.
    </p>
    <h2>Premium + 30 días de Pro (4,99 USD; 2,99 USD hasta el 31 de diciembre de 2026)</h2>
    <p>
      Al reembolsarse esa compra, la cuenta deja de ser Premium (se quitan la insignia y lo Premium de lo que ven los demás;
      tu card queda guardada en tu editor) y Pro se corta en el momento. Si no cancelas antes de que terminen los 30 días,
      Pro se renueva solo a 3,49 USD al mes; si se te cobró ese primer mes y no lo querías, también lo reembolsamos dentro
      de los 14 días desde ese cobro, y conservas Premium.
    </p>
    <h2>Fundador (10 USD, pago único)</h2>
    <p>Dentro de los 14 días se devuelve completo. Al reembolsarse, tu insignia de Fundador y el borde dorado dejan de verse.</p>
    <h2>Renovaciones de Pro</h2>
    <p>
      Cada renovación mensual también se puede reembolsar si la pides dentro de los 14 días desde ese cobro y no usaste el
      servicio de forma abusiva (por ejemplo, pedir un reembolso todos los meses). Al reembolsarse, Pro se desactiva.
    </p>
    <h2>Cómo pedirlo</h2>
    <ul>
      <li>Escribiéndonos a {mail} con el email con el que pagaste.</li>
      <li>O respondiendo el correo de compra de Creem.</li>
    </ul>
    <p>El reembolso vuelve al mismo medio de pago. Según el banco puede tardar entre 5 y 10 días hábiles en verse.</p>
    <h2>Cancelar sin reembolso</h2>
    <p>
      Cancelas cuando quieras desde <a href="/store">{LEGAL.site}/store</a> (botón «Administrar», portal de Creem) o desde el
      link del correo de Creem. No se te vuelve a cobrar y Premium no se pierde. Si cancelas dentro de los 30 días de Pro
      incluidos con Premium, Pro termina en el momento. Si ya pagaste un mes de Pro, lo conservas hasta que ese mes termine.
    </p>
    <h2>Pagos sin terminar</h2>
    <p>
      Si empiezas una compra y no la terminas, Creem puede mandarte un correo para recordártelo. No se cobra nada si no
      completas el pago.
    </p>
    <h2>Tus derechos</h2>
    <p>Esta política no limita los derechos que te dé la ley de defensa del consumidor de tu país.</p>
  </>
);

const CREEM_EN = (
  <>
    <p>
      We want you to pay only if myLand is useful to you. This policy applies to myLand Premium, myLand Pro and myLand Founder. New
      purchases are processed by <b>Creem</b>, our official reseller (Merchant of Record), which issues the refunds.
      Purchases made earlier with <b>Paddle.com</b> (including the earlier monthly Founder plan) stay with Paddle: request their refund from
      Paddle&apos;s email or at {paddleNet}.
    </p>
    <h2>14-day guarantee</h2>
    <p>If you&apos;re not happy, you can request a full refund within <b>14 days</b> of your purchase. No questions asked.</p>
    <h2>Premium + 30 days of Pro (4.99 USD; 2.99 USD until December 31, 2026)</h2>
    <p>
      Once that purchase is refunded, the account is no longer Premium (the badge and the Premium things are removed from
      what others see; your card stays saved in your editor) and Pro ends right away. Unless you cancel before the 30 days
      end, Pro renews automatically at 3.49 USD a month; if you were charged that first month and didn&apos;t want it, we
      also refund it within 14 days of that charge, and you keep Premium.
    </p>
    <h2>Founder (10 USD, one-time payment)</h2>
    <p>Fully refunded within 14 days. Once refunded, your Founder badge and the gold border stop showing.</p>
    <h2>Pro renewals</h2>
    <p>
      Each monthly renewal can also be refunded if you request it within 14 days of that charge and haven&apos;t used the
      service abusively (for example, asking for a refund every month). Once refunded, Pro is turned off.
    </p>
    <h2>How to request it</h2>
    <ul>
      <li>By writing to us at {mail} from the email you paid with.</li>
      <li>Or by replying to Creem&apos;s purchase email.</li>
    </ul>
    <p>The refund goes back to the same payment method. Depending on your bank it may take 5 to 10 business days to show.</p>
    <h2>Cancel without a refund</h2>
    <p>
      Cancel anytime from <a href="/store">{LEGAL.site}/store</a> (the «Manage» button, Creem&apos;s portal) or from the link
      in Creem&apos;s email. You won&apos;t be charged again and you keep Premium. If you cancel within the 30 days of
      Pro included with Premium, Pro ends right away. If you already paid for a month of Pro, you keep it until that month
      ends.
    </p>
    <h2>Unfinished payments</h2>
    <p>
      If you start a purchase and don&apos;t finish it, Creem may send you an email to remind you. Nothing is charged unless
      you complete the payment.
    </p>
    <h2>Your rights</h2>
    <p>This policy does not limit the rights consumer protection law in your country gives you.</p>
  </>
);

const ES = (
  <>
    <p>
      Queremos que pagues solo si myLand Pro te sirve. Esta política aplica a myLand Premium, myLand Pro y myLand Fundador. Los pagos los
      procesa <b>Paddle.com</b>, nuestro revendedor oficial (Merchant of Record), que es quien hace las devoluciones.
    </p>
    <h2>Garantía de 14 días</h2>
    <p>
      Si no te convence, puedes pedir el reembolso completo dentro de los <b>14 días</b> desde tu primer pago de cualquiera
      de los dos planes. No te preguntamos por qué.
    </p>
    <h2>Premium (pago único)</h2>
    <p>
      myLand Premium también tiene <b>14 días de garantía</b> desde la compra. Al reembolsarse, la cuenta deja de ser
      Premium: se quitan la insignia y lo Premium de lo que ven los demás (tu card queda guardada en tu editor). Si era un
      regalo, el reembolso lo pide quien pagó, y el regalo se quita de la cuenta que lo recibió (o el link deja de servir).
      La prueba gratis de Pro que viene con Premium no se cobra; si se te cobró el primer mes de Pro después de la prueba
      y no lo querías, también lo reembolsamos dentro de los 14 días desde ese cobro.
    </p>
    <h2>Renovaciones</h2>
    <p>
      Cada renovación mensual también se puede reembolsar si la pides dentro de los 14 días desde ese cobro y no usaste el
      servicio de forma abusiva (por ejemplo, pedir un reembolso todos los meses).
    </p>
    <h2>Cómo pedirlo</h2>
    <ul>
      <li>Desde el link del mail de compra de Paddle, o en {paddleNet} (buscas tu compra con tu email).</li>
      <li>O escribiéndonos a {mail} con el email con el que pagaste.</li>
    </ul>
    <p>
      El reembolso vuelve al mismo medio de pago. Según el banco puede tardar entre 5 y 10 días hábiles en verse. Al
      reembolsarse un pago, la suscripción se cancela y las funciones Pro se desactivan.
    </p>
    <h2>Cancelar sin reembolso</h2>
    <p>
      Puedes cancelar cuando quieras desde <a href="/store">{LEGAL.site}/store</a>. No se te vuelve a cobrar y conservas Pro
      hasta el final del mes que ya pagaste.
    </p>
    <h2>Tus derechos</h2>
    <p>Esta política no limita los derechos que te dé la ley de defensa del consumidor de tu país.</p>
  </>
);

const EN = (
  <>
    <p>
      We want you to pay only if myLand Pro is useful to you. This policy applies to myLand Premium, myLand Pro and myLand Founder. Payments
      are processed by <b>Paddle.com</b>, our official reseller (Merchant of Record), which issues the refunds.
    </p>
    <h2>14-day guarantee</h2>
    <p>
      If you&apos;re not happy, you can request a full refund within <b>14 days</b> of your first payment for either plan. No
      questions asked.
    </p>
    <h2>Premium (one-time payment)</h2>
    <p>
      myLand Premium also has a <b>14-day guarantee</b> from the purchase. Once refunded, the account is no longer Premium:
      the badge and the Premium things are removed from what others see (your card stays saved in your editor). If it was a
      gift, the person who paid requests the refund, and the gift is removed from the account that got it (or the link
      stops working). The free Pro trial that comes with Premium is not charged; if you were charged the first month of Pro
      after the trial and didn't want it, we also refund it within 14 days of that charge.
    </p>
    <h2>Renewals</h2>
    <p>
      Each monthly renewal can also be refunded if you request it within 14 days of that charge and haven&apos;t used the
      service abusively (for example, asking for a refund every month).
    </p>
    <h2>How to request it</h2>
    <ul>
      <li>From the link in Paddle&apos;s purchase email, or at {paddleNet} (look up your purchase with your email).</li>
      <li>Or by writing to us at {mail} from the email you paid with.</li>
    </ul>
    <p>
      The refund goes back to the same payment method. Depending on your bank it may take 5 to 10 business days to show.
      When a payment is refunded, the subscription is canceled and Pro features are turned off.
    </p>
    <h2>Cancel without a refund</h2>
    <p>
      You can cancel at any time from <a href="/store">{LEGAL.site}/store</a>. You won&apos;t be charged again and you keep Pro
      until the end of the month you already paid for.
    </p>
    <h2>Your rights</h2>
    <p>This policy does not limit the rights consumer protection law in your country gives you.</p>
  </>
);

export default function Reembolsos() {
  return <LegalPage title={{ es: "Política de reembolsos", en: "Refund Policy" }} es={CREEM_LIVE ? CREEM_ES : ES} en={CREEM_LIVE ? CREEM_EN : EN} />;
}
