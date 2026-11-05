import { StaticPage, staticPageMetadata } from "@/components/common/static-page"

export function generateMetadata() {
  return staticPageMetadata("terms-and-conditions")
}

export default function Page() {
  return <StaticPage slug="terms-and-conditions" />
}
