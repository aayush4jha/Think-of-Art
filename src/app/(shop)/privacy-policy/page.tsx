import { StaticPage, staticPageMetadata } from "@/components/common/static-page"

export function generateMetadata() {
  return staticPageMetadata("privacy-policy")
}

export default function Page() {
  return <StaticPage slug="privacy-policy" />
}
