import { StaticPage, staticPageMetadata } from "@/components/common/static-page"

export function generateMetadata() {
  return staticPageMetadata("shipping-policy")
}

export default function Page() {
  return <StaticPage slug="shipping-policy" />
}
