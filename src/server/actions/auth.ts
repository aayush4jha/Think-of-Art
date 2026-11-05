"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { emailSchema, resetPasswordSchema, safeNext, signInSchema, signUpSchema } from "@/lib/validation/auth"
import { siteUrl } from "@/server/env"
import { mergeGuestCart } from "@/server/services/cart"
import { rateLimit } from "@/server/services/rate-limit"
import { toActionError } from "@/server/errors"

export async function signIn(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password"), next: formData.get("next") ?? undefined })
  if (!parsed.success) return fromZodError(parsed.error)
  let destination: string
  try {
    await rateLimit("auth:signin", 10, 300)
    await rateLimit("auth:signin-email", 8, 900, parsed.data.email)
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password })
    if (error) {
      if (error.code === "email_not_confirmed") return fail("Please verify your email first — check your inbox for the link.", { email: ["EMAIL_NOT_CONFIRMED"] })
      return fail("Incorrect email or password.")
    }
    const { data: profile } = await supabase.from("profiles").select("is_blocked").eq("id", data.user.id).maybeSingle()
    if (profile?.is_blocked) {
      await supabase.auth.signOut()
      return fail("This account has been suspended. Please contact support.")
    }
    await mergeGuestCart(data.user.id)
    destination = safeNext(parsed.data.next)
  } catch (err) {
    return toActionError(err, "Could not sign you in. Please try again.")
  }
  redirect(destination)
}

export async function signUp(_: unknown, formData: FormData): Promise<ActionResult<{ email: string }>> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    marketing: formData.get("marketing") === "on",
    next: formData.get("next") ?? undefined,
  })
  if (!parsed.success) return fromZodError(parsed.error)
  if (formData.get("terms") !== "on") return fail("Please accept the terms to continue.", { terms: ["Required"] })
  try {
    await rateLimit("auth:signup", 5, 3600)
    const supabase = await createClient()
    const next = safeNext(parsed.data.next)
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName, marketing_opt_in: parsed.data.marketing ?? false },
        emailRedirectTo: `${siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`,
      },
    })
    if (error) {
      if (error.code === "user_already_exists") return fail("An account with this email already exists. Try signing in.")
      if (error.code === "weak_password") return fail(error.message, { password: [error.message] })
      throw error
    }
    // Existing confirmed users get an obfuscated response with no identities
    if (data.user && data.user.identities?.length === 0) return fail("An account with this email already exists. Try signing in.")
    return ok({ email: parsed.data.email }, "Check your inbox to verify your email address.")
  } catch (err) {
    return toActionError(err, "Could not create your account. Please try again.")
  }
}

export async function resendVerification(email: string): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("auth:resend", 3, 600, parsed.data)
    const supabase = await createClient()
    const { error } = await supabase.auth.resend({ type: "signup", email: parsed.data, options: { emailRedirectTo: `${siteUrl}/auth/confirm?next=/account` } })
    if (error) throw error
    return ok(undefined, "Verification email sent.")
  } catch (err) {
    return toActionError(err, "Could not resend the email. Please wait a minute and try again.")
  }
}

export async function requestPasswordReset(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(formData.get("email"))
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("auth:reset", 5, 900)
    const supabase = await createClient()
    await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/auth/confirm?next=/reset-password` })
    // Same response whether or not the account exists (no user enumeration)
    return ok(undefined, "If an account exists for that email, a reset link is on its way.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function updatePassword(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return fail("Your reset link has expired. Please request a new one.")
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
    if (error) return fail(error.code === "same_password" ? "Choose a password you haven't used before." : error.message)
  } catch (err) {
    return toActionError(err)
  }
  redirect("/account?password=updated")
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next") as string | null)
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  if (error || !data.url) redirect(`/login?error=oauth&next=${encodeURIComponent(next)}`)
  redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/")
}
