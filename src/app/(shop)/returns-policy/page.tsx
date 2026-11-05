import { StaticPage, staticPageMetadata } from "@/components/common/static-page"

export function generateMetadata() {
  return staticPageMetadata("returns-policy")
}

export default function Page() {
  return <StaticPage slug="returns-policy" />
}
