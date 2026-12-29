import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { LEGAL } from "@/lib/legal";
import { CREEM_LIVE } from "@/lib/payProvider";

export const metadata: Metadata = { title: "Términos y condiciones / Terms of Service — myLand" };

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
const paddleTerms = "https://www.paddle.com/legal/checkout-buyer-terms";
const creemSite = "https://www.creem.io";

/** Con Creem (NEXT_PUBLIC_PAYMENTS=creem_live): las compras nuevas las vende Creem; las de Paddle siguen en Paddle. */
const CREEM_ES = (
  <>
    <li>
      myLand Pro es una suscripción mensual que da funciones extra (más espacio, posts más largos, insignias y herramientas
      de diseño). El detalle y los precios están en <a href="/store">{LEGAL.site}/store</a>. Quien tiene el
      plan mensual Fundador de antes lo conserva en Paddle.
    </li>
    <li>
      myLand Fundador es un pago único de 10 USD (+ impuestos; no se renueva) que da una insignia con un número propio y un borde dorado en
      los posts, mientras exista myLand. Es solo decorativo: no incluye Premium ni Pro. Hay uno por cuenta y no se puede
      transferir ni revender. El número se asigna al confirmarse el pago.
    </li>
    <li>
      myLand Premium es un pago único (no se renueva) que da, mientras exista myLand, la insignia verificada, los efectos
      de card, 3 stickers, 3 imágenes en la sala y el diseño de posts. Pro se contrata sobre Premium.
    </li>
    <li>
      Comprar Premium incluye 30 días de Pro, una sola vez por cuenta: pagas 4,99 USD hoy, o 2,99 USD hasta el 31 de diciembre de 2026 (Premium de por vida + 30 días de
      Pro) y, si no cancelas antes de que terminen los 30 días, Pro se renueva solo cada mes a 3,49 USD (+ impuestos). Si
      cancelas, Premium no se pierde. Quien ya es Premium puede sumar Pro por 3,49 USD al mes desde el primer día.
    </li>
    <li>
      Las compras nuevas las procesa nuestro revendedor en línea <b>Creem</b>, que es el comerciante registrado (Merchant
      of Record) de esos pedidos: cobra, calcula los impuestos, atiende las consultas sobre pagos y gestiona las
      devoluciones. Al pagar también aceptas los términos de compra de{" "}
      <a href={creemSite} target="_blank" rel="noopener noreferrer">Creem</a>. Las compras y suscripciones hechas antes con{" "}
      <b>Paddle.com</b> siguen siendo de Paddle (su comerciante registrado), con sus{" "}
      <a href={paddleTerms} target="_blank" rel="noopener noreferrer">términos de compra</a>.
    </li>
    <li>La suscripción a Pro se renueva sola cada mes hasta que la canceles. Los precios no incluyen impuestos, que se suman según tu país.</li>
    <li>
      Cancelas cuando quieras desde {LEGAL.site}/store (botón «Administrar», que abre el portal de Creem) o desde el link del
      correo de Creem. No se te vuelve a cobrar. Si cancelas dentro de los 30 días de Pro incluidos con Premium,
      Pro termina en el momento; si ya pagaste un mes de Pro, lo conservas hasta que ese mes termine.
    </li>
    <li>
      Si empiezas una compra y no la terminas, Creem puede mandarte un correo para recordártelo. Lo puedes ignorar: no se
      cobra nada si no completas el pago.
    </li>
    <li>También puedes regalar Premium: se activa en la cuenta de quien lo recibe, por su @ o con un link de regalo.</li>
    <li>Los reembolsos se rigen por nuestra <a href="/reembolsos">política de reembolsos</a>.</li>
    <li>Si cambiamos el precio, te avisamos antes de que se aplique a tu próxima renovación.</li>
  </>
);

const CREEM_EN = (
  <>
    <li>
      myLand Pro is a monthly subscription that unlocks extra features (more storage, longer posts, badges and design
      tools). Details and prices are at <a href="/store">{LEGAL.site}/store</a>. Whoever has the
      earlier monthly Founder plan keeps it with Paddle.
    </li>
    <li>
      myLand Founder is a one-time payment of 10 USD (+ taxes; it doesn&apos;t renew) that gives a badge with your own number and a gold
      border on your posts for as long as myLand exists. It&apos;s decorative only: it doesn&apos;t include Premium or Pro.
      There&apos;s one per account and it can&apos;t be transferred or resold. The number is assigned once the payment is confirmed.
    </li>
    <li>
      myLand Premium is a one-time payment (it does not renew) that gives, for as long as myLand exists, the verified badge,
      card effects, 3 stickers, 3 images in your space and post design. Pro is added on top of Premium.
    </li>
    <li>
      Buying Premium includes 30 days of Pro, once per account: you pay 4.99 USD today, or 2.99 USD until December 31, 2026 (lifetime Premium + 30 days of Pro)
      and, unless you cancel before the 30 days end, Pro renews automatically every month at 3.49 USD (+ taxes). If you
      cancel, you keep Premium. If you are already Premium, you can add Pro for 3.49 USD a month from day one.
    </li>
    <li>
      New purchases are processed by our online reseller <b>Creem</b>, the Merchant of Record for those orders: it charges
      you, calculates taxes, handles payment inquiries and handles refunds. By paying you also accept{" "}
      <a href={creemSite} target="_blank" rel="noopener noreferrer">Creem</a>&apos;s buyer terms. Purchases and
      subscriptions made earlier with <b>Paddle.com</b> are still sold by Paddle (their Merchant of Record), under its{" "}
      <a href={paddleTerms} target="_blank" rel="noopener noreferrer">buyer terms</a>.
    </li>
    <li>The Pro subscription renews automatically every month until you cancel it. Prices exclude taxes, which are added according to your country.</li>
    <li>
      Cancel anytime from {LEGAL.site}/store (the «Manage» button, which opens Creem&apos;s portal) or from the link in
      Creem&apos;s email. You won&apos;t be charged again. If you cancel within the 30 days of Pro included with Premium,
      Pro ends right away; if you already paid for a month of Pro, you keep it until that month ends.
    </li>
    <li>
      If you start a purchase and don&apos;t finish it, Creem may send you an email to remind you. You can ignore it:
      nothing is charged unless you complete the payment.
    </li>
    <li>You can also gift Premium: it&apos;s activated on the recipient&apos;s account, by their @ or with a gift link.</li>
    <li>Refunds are governed by our <a href="/reembolsos">refund policy</a>.</li>
    <li>If we change the price, we will tell you before it applies to your next renewal.</li>
  </>
);

const ES = (
  <>
    <p>
      Estos términos regulan el uso de myLand ({LEGAL.site}), un servicio operado por <b>{LEGAL.owner}</b> ({LEGAL.country}).
      Al crear una cuenta o usar myLand aceptas estos términos. Si no estás de acuerdo, no uses el servicio.
    </p>
    <h2>1. Qué es myLand</h2>
    <p>
      myLand te permite armar una card y una sala de perfil personalizables, publicarlas en tu link ({LEGAL.site}/tunombre)
      y participar en los muros, el Feed y Explorar. La versión gratuita está en beta: puede cambiar, tener errores o
      interrumpirse.
    </p>
    <h2>2. Tu cuenta</h2>
    <ul>
      <li>Debes tener al menos 13 años (o la edad mínima de tu país para usar servicios en línea).</li>
      <li>Eres responsable de lo que pasa con tu cuenta y de cuidar tu contraseña.</li>
      <li>Tu nombre (@) no puede hacerse pasar por otra persona o marca.</li>
    </ul>
    <h2>3. Tu contenido</h2>
    <p>
      Lo que subes (imágenes, textos, música, stickers) sigue siendo tuyo. Nos das permiso para guardarlo, mostrarlo y
      procesarlo solo para que myLand funcione (por ejemplo, para mostrar tu perfil o achicar imágenes). Debes tener derecho
      a subir lo que subes. Otras personas pueden repostear o descargar tus recursos si lo permites en la configuración de
      tu muro.
    </p>
    <h2>4. Qué no está permitido</h2>
    <ul>
      <li>Contenido sexual explícito, contenido que involucre a menores, violencia gráfica extrema o apología del daño.</li>
      <li>Acoso, odio, amenazas, spam, estafas o suplantación de identidad.</li>
      <li>Contenido que infrinja derechos de autor u otros derechos de terceros.</li>
      <li>Intentar romper, sobrecargar o acceder sin permiso al servicio o a otras cuentas.</li>
    </ul>
    <p>
      Revisamos las imágenes de forma automática y manual. Podemos ocultar o borrar contenido y suspender o cerrar cuentas
      que no cumplan estas reglas.
    </p>
    <h2>5. myLand Pro (suscripción paga)</h2>
    <ul>
      {CREEM_LIVE ? CREEM_ES : (<>
      <li>
        myLand Pro y myLand Fundador son suscripciones mensuales que dan funciones extra (más espacio, posts más largos,
        insignias y herramientas de diseño). El detalle y los precios están en <a href="/store">{LEGAL.site}/store</a>.
      </li>
      <li>
        myLand Premium es un pago único (no se renueva) que da, mientras exista myLand, la insignia verificada, los efectos
        de card, 3 stickers, 3 imágenes en la sala y el diseño de posts. Se puede comprar para uno o regalar a otra cuenta
        (con su @ o con un link de regalo que se usa una sola vez). Pro y Fundador se contratan sobre Premium. Comprar Premium
        para uno incluye una prueba gratis de 30 días de Pro, una sola vez por cuenta: es una suscripción a Pro que, si no
        la cancelas antes de que termine la prueba, se renueva sola al precio de Pro (3,49 USD al mes + impuestos). La
        cancelas cuando quieras desde {LEGAL.site}/store o desde el correo de Paddle; Premium no se pierde al cancelarla.
      </li>
      <li>
        Nuestro proceso de pedidos lo realiza nuestro revendedor en línea <b>Paddle.com</b>. Paddle.com es el comerciante
        registrado (Merchant of Record) de todos nuestros pedidos. Paddle se encarga de las consultas de atención al cliente
        sobre pagos y gestiona las devoluciones. Al pagar también aceptas los{" "}
        <a href={paddleTerms} target="_blank" rel="noopener noreferrer">términos de compra de Paddle</a>.
      </li>
      <li>La suscripción se renueva sola cada mes hasta que la canceles. Los precios no incluyen impuestos, que se suman según tu país.</li>
      <li>Puedes cancelar cuando quieras desde {LEGAL.site}/store o desde el link del mail de Paddle. Conservas Pro hasta el final del período ya pagado.</li>
      <li>Los reembolsos se rigen por nuestra <a href="/reembolsos">política de reembolsos</a>.</li>
      <li>Si cambiamos el precio, te avisamos antes de que se aplique a tu próxima renovación.</li>
      </>)}
    </ul>
    <h2>6. Cierre de cuentas</h2>
    <p>
      Puedes dejar de usar myLand cuando quieras y pedirnos que borremos tu cuenta escribiendo a {mail}. Si cerramos una
      cuenta por incumplir estos términos, una suscripción activa se cancela y no se renueva.
    </p>
    <h2>7. Responsabilidad</h2>
    <p>
      myLand se ofrece "tal cual". Hacemos lo posible para que funcione bien y para cuidar tus datos, pero no garantizamos
      que esté siempre disponible ni libre de errores. En la medida que permita la ley, nuestra responsabilidad total se
      limita a lo que hayas pagado en los últimos 12 meses. Nada de esto limita los derechos que te da la ley de defensa
      del consumidor de tu país.
    </p>
    <h2>8. Cambios</h2>
    <p>
      Podemos actualizar estos términos. Si el cambio es importante, te avisamos en la app o por mail. Seguir usando myLand
      después del cambio significa que lo aceptas.
    </p>
    <h2>9. Ley y contacto</h2>
    <p>Estos términos se rigen por las leyes de la República {LEGAL.country}. Cualquier consulta: {mail}.</p>
  </>
);

const EN = (
  <>
    <p>
      These terms govern the use of myLand ({LEGAL.site}), a service operated by <b>{LEGAL.owner}</b> ({LEGAL.country}). By
      creating an account or using myLand you accept these terms. If you don&apos;t agree, please don&apos;t use the service.
    </p>
    <h2>1. What myLand is</h2>
    <p>
      myLand lets you build a customizable profile card and room, publish them at your link ({LEGAL.site}/yourname) and take
      part in walls, the Feed and Explore. The free version is in beta: it may change, have bugs or be interrupted.
    </p>
    <h2>2. Your account</h2>
    <ul>
      <li>You must be at least 13 years old (or the minimum age to use online services in your country).</li>
      <li>You are responsible for what happens with your account and for keeping your password safe.</li>
      <li>Your name (@) may not impersonate another person or brand.</li>
    </ul>
    <h2>3. Your content</h2>
    <p>
      What you upload (images, text, music, stickers) remains yours. You give us permission to store, display and process
      it only so that myLand works (for example, to show your profile or resize images). You must have the right to upload
      what you upload. Other people may repost or download your resources if you allow it in your wall settings.
    </p>
    <h2>4. What is not allowed</h2>
    <ul>
      <li>Sexually explicit content, content involving minors, extreme graphic violence or promotion of harm.</li>
      <li>Harassment, hate, threats, spam, scams or impersonation.</li>
      <li>Content that infringes copyright or other third-party rights.</li>
      <li>Trying to break, overload or access the service or other accounts without permission.</li>
    </ul>
    <p>
      We review images automatically and manually. We may hide or remove content and suspend or close accounts that break
      these rules.
    </p>
    <h2>5. myLand Pro (paid subscription)</h2>
    <ul>
      {CREEM_LIVE ? CREEM_EN : (<>
      <li>
        myLand Pro and myLand Founder are monthly subscriptions that unlock extra features (more storage, longer posts,
        badges and design tools). Details and prices are at <a href="/store">{LEGAL.site}/store</a>.
      </li>
      <li>
        myLand Premium is a one-time payment (it does not renew) that gives, for as long as myLand exists, the verified
        badge, card effects, 3 stickers, 3 images in your space and post design. You can buy it for yourself or gift it to
        another account (by its @ or with a single-use gift link). Pro and Founder are added on top of Premium. Buying
        Premium for yourself includes a 30-day free trial of Pro, once per account: it is a Pro subscription that, unless
        you cancel it before the trial ends, renews automatically at the Pro price (3.49 USD a month + taxes). You can
        cancel it anytime from {LEGAL.site}/store or from Paddle's email; canceling it doesn't take away Premium.
      </li>
      <li>
        Our order process is conducted by our online reseller <b>Paddle.com</b>. Paddle.com is the Merchant of Record for
        all our orders. Paddle provides all customer service inquiries and handles returns. By paying you also accept{" "}
        <a href={paddleTerms} target="_blank" rel="noopener noreferrer">Paddle&apos;s buyer terms</a>.
      </li>
      <li>The subscription renews automatically every month until you cancel it. Prices exclude taxes, which are added according to your country.</li>
      <li>You can cancel at any time from {LEGAL.site}/store or from the link in Paddle&apos;s email. You keep Pro until the end of the period already paid.</li>
      <li>Refunds are governed by our <a href="/reembolsos">refund policy</a>.</li>
      <li>If we change the price, we will tell you before it applies to your next renewal.</li>
      </>)}
    </ul>
    <h2>6. Closing accounts</h2>
    <p>
      You can stop using myLand at any time and ask us to delete your account by writing to {mail}. If we close an account
      for breaking these terms, any active subscription is canceled and will not renew.
    </p>
    <h2>7. Liability</h2>
    <p>
      myLand is provided &quot;as is&quot;. We do our best to keep it working well and to protect your data, but we don&apos;t
      guarantee it will always be available or error-free. To the extent permitted by law, our total liability is limited
      to what you paid in the last 12 months. Nothing here limits the rights consumer protection law gives you in your
      country.
    </p>
    <h2>8. Changes</h2>
    <p>
      We may update these terms. If the change is important, we will tell you in the app or by email. Continuing to use
      myLand after the change means you accept it.
    </p>
    <h2>9. Law and contact</h2>
    <p>These terms are governed by the laws of the Republic of {LEGAL.country}. Any questions: {mail}.</p>
  </>
);

export default function Terminos() {
  return <LegalPage title={{ es: "Términos y condiciones", en: "Terms of Service" }} es={ES} en={EN} />;
}
