import { redirect } from "next/navigation";
import { sessionUserOrRetry } from "@/lib/supabase/sessionUser";
import Reconnecting from "@/components/site/Reconnecting";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import SetupScreen from "@/components/site/SetupScreen";
import { isMobileUserAgent } from "@/lib/deviceGate";
import { ensureProfile } from "@/server/ensureProfile";

// After signing in with Google: pick myland.lol/<name> (SetupScreen, the
// Auth v4 look). Phones too (then the phone editor, /dashboard).
export default async function SetupPage() {
  const phone = isMobileUserAgent((await headers()).get("user-agent"));
  const supabase = await createClient();
  const { user, retry } = await sessionUserOrRetry(supabase);

  // A slow / down Supabase is not a logout (2026-11-30): wait and retry.
  if (!user && retry) return <Reconnecting />;
  if (!user) redirect("/login");

  // The row SetupScreen updates: created here when missing (ensureProfile.ts).
  const profile = await ensureProfile(supabase, user);

  if (profile && profile.onboarding_completed !== false) {
    redirect("/dashboard");
  }

  const suggested: string =
    (profile?.display_name as string | null) ??
    ((user.user_metadata?.full_name) as string | undefined) ??
    "";

  return <SetupScreen userId={user.id} suggestedName={suggested} phone={phone} />;
}
