import Translator from "@/components/i18n/Translator";
import DragScroll from "@/components/ui/DragScroll";
import type { Metadata, Viewport } from "next";
import { Anton, Bebas_Neue, Bricolage_Grotesque, Caveat, Comic_Neue, Courier_Prime, DM_Sans, Dancing_Script, Geist, Geist_Mono, Grandstander, Great_Vibes, Instrument_Serif, Inter, Pacifico, Playfair_Display, Poppins, Quicksand, Space_Mono } from "next/font/google";
import "./globals.css";
// Block 2: editor-only stylesheet, every rule scoped to [data-mnemo-editor]/[data-mnemo-ui] — see its header.
import "@/ui/editor.css";
// "Grafito" (2026-11-28): the social panels' look (Feed, Explorar, viewer, phone tabs) — gf-* classes only.
import "@/styles/grafito.css";
import "@/styles/pro.css";
import "@/styles/post-tiles.css";
import "@/styles/social-wall.css";
// MyLand OS (rediseño, Etapa 1): tokens --ml-* + componentes base (src/ui/os), todo dentro de .ml / .ml-*.
import "@/styles/myland-os.css";
import "@/styles/premium.css";
import "@/styles/sales.css";
import "@/styles/os-reskin.css";
import { uiCssVarsStylesheet } from "@/ui/tokens";
import { DEFAULT_EDITOR_THEME, editorThemeBootScript, gfThemeBootScript } from "@/lib/editorTheme";
import { AppErrorBoundary } from "@/components/error/AppErrorBoundary";
import PresencePing from "@/components/PresencePing";
import { VerifyGate } from "@/components/verify/Verify";
import ModerationShield from "@/components/moderation/ModerationShield";
import ThumbFallback from "@/components/thumbs/ThumbFallback";
import ModerationNotice from "@/components/moderation/ModerationNotice";
import AppInstallBoot from "@/components/app/AppInstallBoot";
import { PendingGiftBoot } from "@/components/premium/GiftRedeem";

export const metadata: Metadata = {
  title: "myLand",
  // Absolute URLs for the link previews (og:image of /[handle]).
  metadataBase: new URL("https://www.myland.lol"),
  // App instalable (2026-12-09): «Agregar a inicio» en el iPhone abre en pantalla completa con este nombre.
  appleWebApp: { capable: true, title: "myLand", statusBarStyle: "black" },
};
export const viewport: Viewport = { themeColor: "#121015" };

// MYLAND Editor v3 (Phase A): the EDITOR's typefaces, self-hosted by
// next/font (hashed family names). They only define CSS variables on
// <html>; nothing reads them but the editor's type roles (T.type / T.uiFont).
// The canvas keeps its own fonts (globals.css @import, CANVAS_FONTS) — none
// of these families is selectable for a profile (uiTokens.test.ts).
// r2: preload:false + latin only — the public page ([handle]) never uses
// them, so it must not pay for preloading them; a face downloads only when
// editor text actually renders with it (Instrument Serif: not used yet).
const fontDisplay = Bricolage_Grotesque({ subsets: ["latin"], preload: false, variable: "--font-display", display: "swap" });
const fontSans = Geist({ subsets: ["latin"], preload: false, variable: "--font-sans", display: "swap" });
const fontMono = Geist_Mono({ subsets: ["latin"], preload: false, variable: "--font-mono", display: "swap" });
// Grafito panels (Feed, Explorar…): Inter, loaded only when that text renders.
const fontGf = Inter({ subsets: ["latin"], preload: false, variable: "--font-gf", display: "swap" });
const fontSerif = Instrument_Serif({ subsets: ["latin"], preload: false, weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" });
// 2026-12-19, ventas v4 «hoja de planes» (paywalls y /pro, sales.css): Grandstander (títulos y precios) y Caveat (notas a
// mano). Solo se descargan cuando se abre un paywall o /pro.
const fontSaleDisplay = Grandstander({ subsets: ["latin", "latin-ext"], preload: false, variable: "--sale-display", display: "swap" });
const fontSaleHand = Caveat({ subsets: ["latin", "latin-ext"], preload: false, variable: "--sale-hand", display: "swap" });
// Las letras de los posts (2026-12-26, lib/postFonts.ts): solo las leen los posts, y cada archivo baja cuando un post la usa.
const pfDm = DM_Sans({ subsets: ["latin"], preload: false, variable: "--pf-dm", display: "swap" });
const pfPoppins = Poppins({ subsets: ["latin"], weight: "600", preload: false, variable: "--pf-poppins", display: "swap" });
const pfMono = Space_Mono({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-mono", display: "swap" });
const pfPlayfair = Playfair_Display({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-playfair", display: "swap" });
const pfComic = Comic_Neue({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-comic", display: "swap" });
const pfDancing = Dancing_Script({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-dancing", display: "swap" });
const pfBebas = Bebas_Neue({ subsets: ["latin"], weight: "400", preload: false, variable: "--pf-bebas", display: "swap" });
const pfPacifico = Pacifico({ subsets: ["latin"], weight: "400", preload: false, variable: "--pf-pacifico", display: "swap" });
const pfCourier = Courier_Prime({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-courier", display: "swap" });
const pfAnton = Anton({ subsets: ["latin"], weight: "400", preload: false, variable: "--pf-anton", display: "swap" });
const pfVibes = Great_Vibes({ subsets: ["latin"], weight: "400", preload: false, variable: "--pf-vibes", display: "swap" });
const pfQuicksand = Quicksand({ subsets: ["latin"], weight: "700", preload: false, variable: "--pf-quicksand", display: "swap" });
const postFonts = [pfDm, pfPoppins, pfMono, pfPlayfair, pfComic, pfDancing, pfBebas, pfPacifico, pfCourier, pfAnton, pfVibes, pfQuicksand].map(f => f.variable).join(" ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      // 2026-11-30 ("removeChild: el nodo no es hijo de este nodo"): the page said English while its text is Spanish,
      // so Chrome offered / ran its own translation, which rewrites text nodes React owns and breaks it. myLand has
      // its own Spanish / English switch (Translator), so the browser must not translate.
      translate="no"
      className={`dark ${fontDisplay.variable} ${fontSans.variable} ${fontMono.variable} ${fontSerif.variable} ${fontGf.variable} ${fontSaleDisplay.variable} ${fontSaleHand.variable} ${postFonts}`}
      // Editor theme (Light/Dark/OG): dark for no-JS; the boot script below
      // swaps it to the stored preference before hydration (no flash).
      data-editor-theme={DEFAULT_EDITOR_THEME}
      suppressHydrationWarning
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="google" content="notranslate" />
        <script id="mnemo-editor-theme" dangerouslySetInnerHTML={{ __html: editorThemeBootScript() }} />
        {/* Menu redesign Phase 1 / v3 Phase A: the editor's --ui-* custom
            properties (+ one --ui-theme-* set per editor theme), generated
            from src/ui/tokens.ts — the single source. editor.css only
            references them. */}
        <style id="mnemo-ui-tokens" dangerouslySetInnerHTML={{ __html: uiCssVarsStylesheet() }} />
        {/* Grafito: Feed / Explorar claro u oscuro. MyLand OS (Etapa 2): follows the editor theme (one switch, Vos › Apariencia). */}
        <script id="myland-gf-theme" dangerouslySetInnerHTML={{ __html: gfThemeBootScript() }} />
      </head>
      <body>
        <AppErrorBoundary>{children}</AppErrorBoundary>
        <PresencePing />
        <VerifyGate />
        <ModerationShield />
        <ThumbFallback />
        <ModerationNotice />
        <Translator />
        <DragScroll />
        {process.env.NEXT_PUBLIC_POST_TEST === "1" && (
          <div style={{ position: "fixed", top: 4, left: "50%", transform: "translateX(-50%)", zIndex: 99999, pointerEvents: "none", whiteSpace: "nowrap", padding: "3px 9px", borderRadius: 9, background: "#ffd54a", color: "#111", font: "600 11px/1.3 system-ui, sans-serif" }}>
            Modo prueba: tus posts los ves solo tú y se borran solos
          </div>
        )}
        <AppInstallBoot />
        <PendingGiftBoot />
      </body>
    </html>
  );
}
