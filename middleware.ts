import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/setup"];
const AUTH_TIMEOUT_MS    = 4000;

const hasSessionCookie = (request: NextRequest) =>
  request.cookies.getAll().some(c => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && !!c.value);

export async function middleware(request: NextRequest) {
  const isProtected = PROTECTED_PREFIXES.some(p => request.nextUrl.pathname.startsWith(p));
  const hasSession = hasSessionCookie(request);
  // The landing / login for someone without a session: nothing to do, no Supabase call.
  if (!hasSession && !isProtected) return NextResponse.next({ request });

  let supabaseResponse = NextResponse.next({ request });

  // Fail fast if env vars are missing — avoids a cryptic crash deeper in the stack
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    console.error("[middleware] Missing Supabase environment variables");
    return NextResponse.next({ request }); // passthrough — app will show its own error
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // 2026-11-30 ("me deslogueo cada tanto"): no session saved at all → login. With one, never send to the login for a
  // slow Supabase (the old getUser() + 4 s timeout did, so a busy Auth looked like a logout). getSession() only reads
  // the cookie and refreshes it when it expired (the new cookie goes in the response); the page and the database check
  // the token themselves.
  if (!hasSession && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), AUTH_TIMEOUT_MS));
  await Promise.race([supabase.auth.getSession().catch(() => null), timeout]);

  return supabaseResponse;
}

export const config = {
  // "/", /login, /crear and /reset-password read the session on the server too (2026-12-23). A page cannot save the
  // refreshed cookie, so an expired session spent its refresh token there and the person was logged out (the installed
  // app opens "/"). Here the new cookie goes back in the response.
  // /admin too (2026-12-31): it reads the session on the server and could not save the renewed cookie.
  matcher: ["/", "/login", "/crear", "/reset-password", "/dashboard/:path*", "/setup", "/admin"],
};
