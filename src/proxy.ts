import { NextResponse, type NextRequest } from "next/server"
import { updateSession } from "@/lib/supabase/proxy"

const PROTECTED_PREFIXES = ["/account", "/admin"]
const SESSION_COOKIE = "toa_sid"

/**
 * Refreshes the Supabase session cookie and performs optimistic redirects for
 * protected areas. Real authorisation happens in pages, actions and RLS.
 */
export async function proxy(request: NextRequest) {
  const { response, supabase, userId } = await updateSession(request)
  const { pathname, search } = request.nextUrl

  const isProtected = pathname === "/wishlist" || PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  if (isProtected && !userId) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  // Hide the admin panel entirely (real 404) from signed-in users without a staff/advisor role.
  // Pages and server actions re-check authorisation; this only avoids revealing the panel.
  if (userId && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId)
    if (!(roles ?? []).some((r) => r.role === "admin" || r.role === "staff" || r.role === "advisor")) {
      return NextResponse.rewrite(new URL("/__not-found", request.url))
    }
  }

  if (!request.cookies.get(SESSION_COOKIE)) {
    response.cookies.set(SESSION_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    })
  }
  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/webhooks|api/cron|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
}
