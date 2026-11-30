import type { Metadata } from "next";
import { LEGAL, LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Términos y condiciones — myLand" };

export default function Terminos() {
  return (
    <LegalPage title="Términos y condiciones">
      <p>
        Estos términos regulan el uso de myLand ({LEGAL.site}), un servicio operado por <b>{LEGAL.owner}</b> ({LEGAL.country}).
        Al crear una cuenta o usar myLand aceptas estos términos. Si no estás de acuerdo, no uses el servicio.
      </p>

      <h2>1. Qué es myLand</h2>
      <p>
        myLand te permite armar una card y una sala de perfil personalizables, publicarlas en tu link
        ({LEGAL.site}/tunombre) y participar en los muros, el Feed y Explorar. La versión gratuita está en beta: puede cambiar,
        tener errores o interrumpirse.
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
        procesarlo solo para que myLand funcione (por ejemplo, para mostrar tu perfil o achicar imágenes). Debes tener
        derecho a subir lo que subes. Otras personas pueden repostear o descargar tus recursos si lo permites en la
        configuración de tu muro.
      </p>

      <h2>4. Qué no está permitido</h2>
      <ul>
        <li>Contenido sexual explícito, contenido que involucre a menores, violencia gráfica extrema o apología del daño.</li>
        <li>Acoso, odio, amenazas, spam, estafas o suplantación de identidad.</li>
        <li>Contenido que infrinja derechos de autor u otros derechos de terceros.</li>
        <li>Intentar romper, sobrecargar o acceder sin permiso al servicio o a otras cuentas.</li>
      </ul>
      <p>
        Revisamos las imágenes de forma automática y manual. Podemos ocultar o borrar contenido y suspender o cerrar
        cuentas que no cumplan estas reglas.
      </p>

      <h2>5. myLand Pro (suscripción paga)</h2>
      <ul>
        <li>
          myLand Pro y myLand Fundador son suscripciones mensuales que dan funciones extra (más espacio, posts más largos,
          insignias y herramientas de diseño). El detalle y los precios están en <a href="/pro">{LEGAL.site}/pro</a>.
        </li>
        <li>
          Nuestro proceso de pedidos lo realiza nuestro revendedor en línea <b>Paddle.com</b>. Paddle.com es el comerciante
          registrado (Merchant of Record) de todos nuestros pedidos. Paddle se encarga de las consultas de atención al
          cliente sobre pagos y gestiona las devoluciones. Al pagar también aceptas los{" "}
          <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noopener noreferrer">términos de compra de Paddle</a>.
        </li>
        <li>La suscripción se renueva sola cada mes hasta que la canceles. Los precios pueden no incluir impuestos, que se suman según tu país.</li>
        <li>Puedes cancelar cuando quieras desde {LEGAL.site}/pro o desde el link del mail de Paddle. Conservas Pro hasta el final del período ya pagado.</li>
        <li>Los reembolsos se rigen por nuestra <a href="/reembolsos">política de reembolsos</a>.</li>
        <li>Si cambiamos el precio, te avisamos antes de que se aplique a tu próxima renovación.</li>
      </ul>

      <h2>6. Cierre de cuentas</h2>
      <p>
        Puedes dejar de usar myLand cuando quieras y pedirnos que borremos tu cuenta escribiendo a {LEGAL.email}. Si cerramos
        una cuenta por incumplir estos términos, una suscripción activa se cancela y no se renueva.
      </p>

      <h2>7. Responsabilidad</h2>
      <p>
        myLand se ofrece "tal cual". Hacemos lo posible para que funcione bien y para cuidar tus datos, pero no garantizamos
        que esté siempre disponible ni libre de errores. En la medida que permita la ley, nuestra responsabilidad total
        se limita a lo que hayas pagado en los últimos 12 meses. Nada de esto limita los derechos que te da la ley de
        defensa del consumidor de tu país.
      </p>

      <h2>8. Cambios</h2>
      <p>
        Podemos actualizar estos términos. Si el cambio es importante, te avisamos en la app o por mail. Seguir usando
        myLand después del cambio significa que lo aceptas.
      </p>

      <h2>9. Ley y contacto</h2>
      <p>
        Estos términos se rigen por las leyes de la República {LEGAL.country}.
        Cualquier consulta: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
      </p>
    </LegalPage>
  );
}
