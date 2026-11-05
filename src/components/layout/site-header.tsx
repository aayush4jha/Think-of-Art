import { getNavigation, getPopularSearches } from "@/server/queries/catalog"
import { getBanners } from "@/server/queries/content"
import { getSettings } from "@/server/settings"
import { Logo } from "@/components/brand/logo"
import { AnnouncementBar } from "./announcement-bar"
import { HeaderActions } from "./header-actions"
import { MegaMenu } from "./mega-menu"
import { MobileNav, MobileSearchButton } from "./mobile-nav"
import { SearchBox } from "./search-box"

export async function SiteHeader() {
  const [nav, popular, announcements, settings] = await Promise.all([getNavigation(), getPopularSearches(), getBanners("announcement"), getSettings()])
  const siteName = settings.general.site_name
  return (
    <>
      <AnnouncementBar messages={announcements.map((a) => ({ id: a.id, title: a.title, cta_href: a.cta_href }))} />
      <header className="sticky top-0 z-40 border-b border-hairline bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
        <div className="container-page flex h-16 items-center gap-3 lg:h-[72px] lg:gap-8">
          <div className="flex items-center gap-1 lg:hidden">
            <MobileNav nav={nav} popular={popular} siteName={siteName} />
          </div>
          <Logo name={siteName} className="min-w-0 shrink [&>span]:text-[1.35rem] sm:[&>span]:text-[1.6rem]" />
          <SearchBox popular={popular} className="mx-auto hidden w-full max-w-xl lg:block" />
          <div className="ml-auto flex shrink-0 items-center lg:ml-0">
            <MobileSearchButton popular={popular} />
            <HeaderActions />
          </div>
        </div>
        <MegaMenu nav={nav} />
      </header>
    </>
  )
}
