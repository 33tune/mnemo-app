import type { Metadata } from "next";
import { LEGAL, LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Política de privacidad — myLand" };

export default function Privacidad() {
  return (
    <LegalPage title="Política de privacidad">
      <p>
        Esta política explica qué datos guarda myLand ({LEGAL.site}), operado por <b>{LEGAL.owner}</b> ({LEGAL.country}),
        para qué los usa y qué puedes hacer con ellos. No vendemos tus datos ni mostramos publicidad.
      </p>

      <h2>Qué datos guardamos</h2>
      <ul>
        <li><b>Cuenta:</b> tu email, tu contraseña (cifrada, nunca la vemos) o tu cuenta de Google si entras con ella.</li>
        <li><b>Tu perfil:</b> tu nombre (@), tu card, tu sala y lo que subes (imágenes, música, stickers, textos y posts).</li>
        <li><b>Actividad en myLand:</b> visitas a perfiles (sin decir quién visita a quién al dueño), favoritos, likes, reposts, cuándo estuviste conectado (lo puedes ocultar) y eventos de uso básicos para mejorar la app.</li>
        <li><b>Pagos:</b> si te haces Pro, Paddle nos dice tu plan, el estado de la suscripción y las fechas. <b>Nunca vemos ni guardamos los datos de tu tarjeta</b>: los maneja Paddle.</li>
        <li><b>Datos técnicos:</b> tipo de dispositivo y navegador, y errores de la app, para que todo funcione.</li>
      </ul>

      <h2>Para qué los usamos</h2>
      <ul>
        <li>Para darte el servicio: mostrar tu perfil, guardar tus cambios, tu Feed y tus avisos.</li>
        <li>Para cuidar la comunidad: revisar imágenes y reportes, y frenar spam y abusos.</li>
        <li>Para mandarte los mails necesarios (código de acceso, avisos importantes de la cuenta).</li>
        <li>Para cobrar y activar myLand Pro.</li>
      </ul>

      <h2>Con quién se comparten</h2>
      <p>Solo con los proveedores que hacen funcionar myLand, y solo lo que cada uno necesita:</p>
      <ul>
        <li><b>Supabase</b> (base de datos, archivos y cuentas; servidores en Estados Unidos).</li>
        <li><b>Vercel</b> (hosting de la web).</li>
        <li><b>Paddle</b> (pagos de myLand Pro, como Merchant of Record; ver su <a href="https://www.paddle.com/legal/privacy" target="_blank" rel="noopener noreferrer">política de privacidad</a>).</li>
        <li><b>Resend</b> y <b>Brevo</b> (envío de mails).</li>
        <li><b>OpenAI</b> (revisión automática de imágenes para detectar contenido prohibido; no se usan para entrenar).</li>
        <li><b>Cloudflare</b> (protección contra bots) y <b>Google</b> (si entras con Google).</li>
        <li><b>Sentry</b> (reportes de errores, sin datos personales).</li>
      </ul>
      <p>Lo que publicas en tu perfil, tu muro o el Feed es público para cualquiera que lo visite.</p>

      <h2>Cuánto tiempo</h2>
      <p>
        Guardamos tus datos mientras tengas cuenta. Los eventos de uso se borran a los 90 días, y los archivos que ya no
        usas se borran solos a las 24 horas. Si borras tu cuenta, borramos tu perfil y tu contenido; los registros de pago
        los conserva Paddle por obligación legal.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedirnos acceder a tus datos, corregirlos o borrarlos, y oponerte a su uso, escribiendo a{" "}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Si estás en Argentina, también puedes reclamar ante la Agencia
        de Acceso a la Información Pública (autoridad de la Ley 25.326); en la Unión Europea, ante tu autoridad de
        protección de datos.
      </p>

      <h2>Cookies y almacenamiento</h2>
      <p>
        Usamos cookies y almacenamiento del navegador solo para mantener tu sesión iniciada y recordar tus preferencias
        (idioma, tema, lo que ya viste). No usamos cookies de publicidad ni de rastreo de terceros.
      </p>

      <h2>Menores</h2>
      <p>myLand no es para menores de 13 años. Si crees que un menor de 13 tiene cuenta, escríbenos y la borramos.</p>

      <h2>Cambios</h2>
      <p>Si cambiamos esta política de forma importante, te avisamos en la app o por mail.</p>
    </LegalPage>
  );
}
