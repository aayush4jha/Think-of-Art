import Image from "next/image"
import { Logo } from "@/components/brand/logo"
import { getBanners } from "@/server/queries/content"

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const banners = await getBanners("hero")
  const art = banners[0]?.mobile_image_url ?? banners[0]?.image_url
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{children}</main>
      </div>
      <div className="relative hidden bg-wall lg:block">
        {art && <Image src={art} alt="" fill priority sizes="55vw" className="object-cover" />}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/60 to-transparent p-10 text-paper">
          <p className="font-display text-3xl leading-tight">“Art washes away from the soul the dust of everyday life.”</p>
          <p className="mt-2 text-sm text-paper/80">— Pablo Picasso</p>
        </div>
      </div>
    </div>
  )
}
