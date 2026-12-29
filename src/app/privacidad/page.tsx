import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { LEGAL } from "@/lib/legal";
import { CREEM_LIVE } from "@/lib/payProvider";

export const metadata: Metadata = { title: "Política de privacidad / Privacy Policy — myLand" };

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
const paddlePriv = "https://www.paddle.com/legal/privacy";

const ES = (
  <>
    <p>
      Esta política explica qué datos guarda myLand ({LEGAL.site}), operado por <b>{LEGAL.owner}</b> ({LEGAL.country}), para
      qué los usa y qué puedes hacer con ellos. No vendemos tus datos ni mostramos publicidad.
    </p>
    <h2>Qué datos guardamos</h2>
    <ul>
      <li><b>Cuenta:</b> tu email, tu contraseña (cifrada, nunca la vemos) o tu cuenta de Google si entras con ella.</li>
      <li><b>Tu perfil:</b> tu nombre (@), tu card, tu sala y lo que subes (imágenes, música, stickers, textos y posts).</li>
      <li><b>Actividad en myLand:</b> visitas a perfiles (sin decirle al dueño quién lo visitó), favoritos, likes, reposts, cuándo estuviste conectado (lo puedes ocultar) y eventos de uso básicos para mejorar la app.</li>
      {CREEM_LIVE
        ? <li><b>Pagos:</b> si compras Premium o Pro, Creem (o Paddle, si compraste antes con Paddle) nos dice tu plan, el estado de la suscripción, las fechas y un identificador de cliente. <b>Nunca vemos ni guardamos los datos de tu tarjeta</b>: los maneja quien te cobra.</li>
        : <li><b>Pagos:</b> si te haces Pro, Paddle nos dice tu plan, el estado de la suscripción y las fechas. <b>Nunca vemos ni guardamos los datos de tu tarjeta</b>: los maneja Paddle.</li>}
      <li><b>Datos técnicos:</b> tipo de dispositivo y navegador, y errores de la app, para que todo funcione.</li>
      <li><b>Invitaciones:</b> quién te invitó, si llegaste por un link de visita. Para saber si dos cuentas son de la misma persona guardamos una marca de tu navegador y tu conexión, cifradas: nadie puede ver tu dirección IP. Las dos se borran a los 90 días.</li>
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
      {CREEM_LIVE && <li><b>Creem</b> (pagos nuevos de myLand Premium y Pro, como Merchant of Record). Recibe el email con el que pagas; si empiezas una compra y no la terminas, puede mandarte un correo para recordártelo.</li>}
      <li><b>Paddle</b> ({CREEM_LIVE ? "pagos hechos antes con Paddle" : "pagos de myLand Pro"}, como Merchant of Record; ver su <a href={paddlePriv} target="_blank" rel="noopener noreferrer">política de privacidad</a>).</li>
      <li><b>Resend</b> y <b>Brevo</b> (envío de mails).</li>
      <li><b>OpenAI</b> (revisión automática de imágenes para detectar contenido prohibido).</li>
      <li><b>Cloudflare</b> (protección contra bots y las imágenes que subes en tus posts) y <b>Google</b> (si entras con Google).</li>
      <li><b>Sentry</b> (reportes de errores, sin datos personales).</li>
    </ul>
    <p>Lo que publicas en tu perfil, tu muro o el Feed es público para cualquiera que lo visite.</p>
    <h2>Cuánto tiempo</h2>
    <p>
      Guardamos tus datos mientras tengas cuenta. Los eventos de uso se borran a los 90 días, y los archivos que ya no usas
      se borran solos a las 24 horas. Si borras tu cuenta, borramos tu perfil y tu contenido; los registros de pago los
      conserva {CREEM_LIVE ? "quien te cobró (Creem o Paddle)" : "Paddle"} por obligación legal.
    </p>
    <h2>Tus derechos</h2>
    <p>
      Puedes pedirnos acceder a tus datos, corregirlos o borrarlos, y oponerte a su uso, escribiendo a {mail}. Si estás en
      Argentina, también puedes reclamar ante la Agencia de Acceso a la Información Pública (autoridad de la Ley 25.326); en
      la Unión Europea, ante tu autoridad de protección de datos.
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
  </>
);

const EN = (
  <>
    <p>
      This policy explains what data myLand ({LEGAL.site}), operated by <b>{LEGAL.owner}</b> ({LEGAL.country}), stores, what
      it&apos;s used for and what you can do about it. We don&apos;t sell your data and we don&apos;t show ads.
    </p>
    <h2>What we store</h2>
    <ul>
      <li><b>Account:</b> your email, your password (encrypted, we never see it) or your Google account if you sign in with it.</li>
      <li><b>Your profile:</b> your name (@), your card, your room and what you upload (images, music, stickers, text and posts).</li>
      <li><b>Activity on myLand:</b> profile visits (owners aren&apos;t told who visited), favorites, likes, reposts, when you were online (you can hide it) and basic usage events to improve the app.</li>
      {CREEM_LIVE
        ? <li><b>Payments:</b> if you buy Premium or Pro, Creem (or Paddle, if you bought earlier with Paddle) tells us your plan, the subscription status, its dates and a customer ID. <b>We never see or store your card details</b>: whoever charges you handles them.</li>
        : <li><b>Payments:</b> if you go Pro, Paddle tells us your plan, the subscription status and its dates. <b>We never see or store your card details</b>: Paddle handles them.</li>}
      <li><b>Technical data:</b> device and browser type, and app errors, so everything works.</li>
      <li><b>Invitations:</b> who invited you, if you came through a visit link. To tell whether two accounts belong to the same person we keep a mark of your browser and your connection, encrypted: nobody can see your IP address. Both are deleted after 90 days.</li>
    </ul>
    <h2>What we use it for</h2>
    <ul>
      <li>To provide the service: show your profile, save your changes, your Feed and your notifications.</li>
      <li>To keep the community safe: review images and reports, and stop spam and abuse.</li>
      <li>To send you necessary emails (sign-in codes, important account notices).</li>
      <li>To charge for and activate myLand Pro.</li>
    </ul>
    <h2>Who it&apos;s shared with</h2>
    <p>Only with the providers that make myLand work, and only what each one needs:</p>
    <ul>
      <li><b>Supabase</b> (database, files and accounts; servers in the United States).</li>
      <li><b>Vercel</b> (website hosting).</li>
      {CREEM_LIVE && <li><b>Creem</b> (new myLand Premium and Pro payments, as Merchant of Record). It receives the email you pay with; if you start a purchase and don&apos;t finish it, it may send you an email to remind you.</li>}
      <li><b>Paddle</b> ({CREEM_LIVE ? "payments made earlier with Paddle" : "myLand Pro payments"}, as Merchant of Record; see their <a href={paddlePriv} target="_blank" rel="noopener noreferrer">privacy policy</a>).</li>
      <li><b>Resend</b> and <b>Brevo</b> (sending emails).</li>
      <li><b>OpenAI</b> (automatic image review to detect prohibited content).</li>
      <li><b>Cloudflare</b> (bot protection and the images you upload in your posts) and <b>Google</b> (if you sign in with Google).</li>
      <li><b>Sentry</b> (error reports, without personal data).</li>
    </ul>
    <p>What you publish on your profile, your wall or the Feed is public to anyone who visits it.</p>
    <h2>How long</h2>
    <p>
      We keep your data while you have an account. Usage events are deleted after 90 days, and files you no longer use are
      deleted automatically after 24 hours. If you delete your account, we delete your profile and your content; payment
      records are kept by {CREEM_LIVE ? "whoever charged you (Creem or Paddle)" : "Paddle"} as required by law.
    </p>
    <h2>Your rights</h2>
    <p>
      You can ask us to access, correct or delete your data, or object to its use, by writing to {mail}. In Argentina you
      can also file a complaint with the Agencia de Acceso a la Información Pública (Law 25.326 authority); in the European
      Union, with your data protection authority.
    </p>
    <h2>Cookies and storage</h2>
    <p>
      We use cookies and browser storage only to keep you signed in and remember your preferences (language, theme, what
      you&apos;ve already seen). We don&apos;t use advertising or third-party tracking cookies.
    </p>
    <h2>Children</h2>
    <p>myLand is not for children under 13. If you believe a child under 13 has an account, write to us and we will delete it.</p>
    <h2>Changes</h2>
    <p>If we change this policy in an important way, we will tell you in the app or by email.</p>
  </>
);

export default function Privacidad() {
  return <LegalPage title={{ es: "Política de privacidad", en: "Privacy Policy" }} es={ES} en={EN} />;
}
