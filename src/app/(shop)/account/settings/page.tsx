import { requireUser } from "@/server/auth"
import { SecurityForms } from "@/components/account/profile-forms"

export const metadata = { title: "Account settings" }

export default async function SettingsPage() {
  const viewer = await requireUser("/account/settings")
  return (
    <div className="max-w-2xl">
      <h1 className="display-md">Account settings</h1>
      <div className="mt-8"><SecurityForms email={viewer.email ?? ""} /></div>
    </div>
  )
}
