import { requireUser } from "@/server/auth"
import { ProfileForm } from "@/components/account/profile-forms"

export const metadata = { title: "Profile" }

export default async function ProfilePage() {
  const viewer = await requireUser("/account/profile")
  const p = viewer.profile!
  return (
    <div className="max-w-2xl">
      <h1 className="display-md">Profile</h1>
      <div className="mt-8"><ProfileForm profile={p} /></div>
    </div>
  )
}
