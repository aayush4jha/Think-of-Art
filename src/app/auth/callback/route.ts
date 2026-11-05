import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { safeNext } from "@/lib/validation/auth"
import { mergeGuestCart } from "@/server/services/cart"
import { sendEmail } from "@/server/email/send"

/** OAuth (Google) and PKCE code exchange. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get("code")
  const next = safeNext(searchParams.get("next"))

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data.user) {
      const { data: profile } = await supabase.from("profiles").select("is_blocked, created_at").eq("id", data.user.id).maybeSingle()
      if (profile?.is_blocked) {
        await supabase.auth.signOut()
        return NextResponse.redirect(new URL("/login?error=suspended", origin))
      }
      await mergeGuestCart(data.user.id)
      const isNew = profile && Date.now() - new Date(profile.created_at).getTime() < 5 * 60_000
      if (isNew && data.user.email) {
        const name = (data.user.user_metadata?.full_name as string | undefined) ?? "there"
        await sendEmail({ to: data.user.email, template: "welcome", data: { name }, related: { type: "user", id: data.user.id } })
      }
      return NextResponse.redirect(new URL(next, origin))
    }
  }
  return NextResponse.redirect(new URL("/login?error=oauth", origin))
}
