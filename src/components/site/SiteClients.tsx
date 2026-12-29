"use client";
/**
 * Client entry points of the landing (/) and the auth page (/login). The
 * design files read window / location while they construct, so they render
 * on the client only; these wrappers hand them the app's services.
 */
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { checkHandle, siteAuth } from "./siteAuth";
import "./site.css";
import { BetaBanner } from "@/components/beta/BetaBits";
import { track, trackOnce } from "@/lib/track";
import { BADGES_ON } from "@/lib/badges";
import { rememberedInvite, rememberInvite, useInviter } from "@/lib/badgesClient";
import { inviteCode } from "@/lib/invite";

const LandingPage = dynamic(() => import("./LandingPage"), { ssr: false });
const AuthPage = dynamic(() => import("./AuthPage"), { ssr: false });
import CrearPage from "./CrearPage";
import { LandingPlans } from "./LandingPlans";

// The design's display faces (Archivo with its width axis, Unbounded, Funnel
// Display, Bricolage Grotesque — the landing's and the auth page's "Tipografía").
const FONTS_HREF = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,700..900&family=Unbounded:wght@500;700;800;900&family=Funnel+Display:wght@500;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,500..800&display=swap";

/** The page background and smooth anchor scrolling, only while a site page is up. */
function usePageChrome(bg: string) {
  useEffect(() => {
    const html = document.documentElement, body = document.body;
    const prev = { scroll: html.style.scrollBehavior, bg: body.style.background, ox: body.style.overflowX };
    html.style.scrollBehavior = "smooth";
    body.style.background = bg;
    body.style.overflowX = "hidden";
    return () => { html.style.scrollBehavior = prev.scroll; body.style.background = prev.bg; body.style.overflowX = prev.ox; };
  }, [bg]);
}

function Fonts() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="stylesheet" href={FONTS_HREF} precedence="default" />
    </>
  );
}

export function LandingClient() {
  const router = useRouter();
  usePageChrome("#0E0C12");
  useEffect(() => { trackOnce("landing_view"); }, []);
  return (
    <>
      <Fonts />
      <LandingPage checkHandle={checkHandle} plans={<LandingPlans />} navigate={(url: string) => {
        if (url.includes("from=claim")) track("claim_click");
        router.push(url);
      }} />
      <BetaBanner />
    </>
  );
}

export function AuthClient({ initialError }: { initialError?: string }) {
  const router = useRouter();
  usePageChrome("#0E0C12");
  useEffect(() => { trackOnce("login_view"); }, []);
  // «¿Te invitó alguien?»: si llegó por un link de visita, ya viene puesto.
  const [code, setCode] = useState(""), inviter = useInviter(code);
  useEffect(() => { setCode(rememberedInvite() ?? ""); }, []);
  return (
    <>
      <Fonts />
      <AuthPage checkHandle={checkHandle} auth={siteAuth} initialError={initialError}
        invite={BADGES_ON ? { value: code, onChange: (v: string) => { setCode(v); rememberInvite(inviteCode(v)); }, ...inviter } : undefined}
        navigate={(url: string) => { router.push(url); router.refresh(); }} />
      <BetaBanner top={12} />
    </>
  );
}

/** /crear (2026-11-20): the page the TikTok link opens — straight to claiming a name. */
export function CrearClient() {
  const router = useRouter();
  usePageChrome("#0E0C12");
  useEffect(() => { trackOnce("landing_view"); }, []);
  return (
    <>
      <Fonts />
      <CrearPage checkHandle={checkHandle} navigate={(url: string) => { track("claim_click"); router.push(url); }} />
    </>
  );
}
