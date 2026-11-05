import type { LucideIcon } from "lucide-react"
import {
  BarChart3, BookOpen, Boxes, ClipboardList, FileText, FolderTree, Gauge, Image as ImageIcon, Inbox, LayoutTemplate,
  LifeBuoy, Mail, MessageSquareQuote, ScrollText, Settings, ShieldCheck, ShoppingCart, Sparkles, Star, Tag, Users,
} from "lucide-react"

export type AdminNavItem = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean; advisorVisible?: boolean }

export const ADMIN_NAV: { group: string; items: AdminNavItem[] }[] = [
  { group: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: Gauge }, { href: "/admin/reports", label: "Reports", icon: BarChart3 }] },
  {
    group: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/coupons", label: "Coupons", icon: Tag },
    ],
  },
  {
    group: "Catalogue",
    items: [
      { href: "/admin/artworks", label: "Artworks", icon: ImageIcon },
      { href: "/admin/categories", label: "Categories & taxonomy", icon: FolderTree },
      { href: "/admin/collections", label: "Collections", icon: Boxes },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    group: "Customers",
    items: [
      { href: "/admin/advisory", label: "Art advisory", icon: Sparkles, advisorVisible: true },
      { href: "/admin/inquiries", label: "Inquiries", icon: Inbox, advisorVisible: true },
      { href: "/admin/support", label: "Support tickets", icon: LifeBuoy },
      { href: "/admin/newsletter", label: "Newsletter", icon: Mail },
    ],
  },
  {
    group: "Content",
    items: [
      { href: "/admin/content/homepage", label: "Homepage", icon: LayoutTemplate },
      { href: "/admin/content/blog", label: "Blog", icon: BookOpen },
      { href: "/admin/content/testimonials", label: "Testimonials", icon: MessageSquareQuote },
      { href: "/admin/content/faqs", label: "FAQs", icon: ClipboardList },
      { href: "/admin/content/pages", label: "Pages", icon: FileText },
    ],
  },
  {
    group: "System",
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
      { href: "/admin/team", label: "Team & roles", icon: ShieldCheck, adminOnly: true },
      { href: "/admin/logs", label: "Audit & email logs", icon: ScrollText },
    ],
  },
]
