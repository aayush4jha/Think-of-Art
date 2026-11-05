import { NextResponse, type NextRequest } from "next/server"
import type { EmailOtpType } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { safeNext } from "@/lib/validation/auth"
import { mergeGuestCart } from "@/server/services/cart"
import { sendEmail } from "@/server/email/send"

/** Email links (signup, recovery, email change) land here with a token hash. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type") as EmailOtpType | null
  const next = safeNext(searchParams.get("next"), type === "recovery" ? "/reset-password" : "/account")

  const code = searchParams.get("code")
  if ((tokenHash && type) || code) {
    const supabase = await createClient()
    // token_hash links come from our email templates; `code` from the default PKCE redirect
    const { data, error } = tokenHash && type
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : await supabase.auth.exchangeCodeForSession(code!)
    if (!error && data.user) {
      await mergeGuestCart(data.user.id)
      const justConfirmed = Boolean(data.user.email_confirmed_at && Date.now() - new Date(data.user.email_confirmed_at).getTime() < 10 * 60_000)
      if (type === "signup" || type === "email" || (!type && justConfirmed && !next.startsWith("/reset-password"))) {
        const name = (data.user.user_metadata?.full_name as string | undefined) ?? "there"
        await sendEmail({ to: data.user.email!, template: "welcome", data: { name }, related: { type: "user", id: data.user.id } })
      }
      return NextResponse.redirect(new URL(type === "signup" ? `${next}${next.includes("?") ? "&" : "?"}welcome=1` : next, origin))
    }
  }
  return NextResponse.redirect(new URL("/login?error=link_expired", origin))
}
