import Image from "next/image"
import { cn } from "@/lib/utils"

/**
 * Presents an artwork the way a gallery hangs it: the true aspect ratio,
 * centred on a soft wall with a contact shadow. Never crops the work.
 */
export function HungArtwork({
  src,
  alt,
  width,
  height,
  sizes,
  priority,
  frameRatio = 4 / 5,
  padding = "9%",
  className,
  hoverSrc,
}: {
  src: string | null
  alt: string
  width?: number | null
  height?: number | null
  sizes: string
  priority?: boolean
  frameRatio?: number
  padding?: string
  className?: string
  hoverSrc?: string | null
}) {
  const ratio = width && height ? width / height : 1
  const wide = ratio >= frameRatio
  return (
    <div className={cn("art-frame group/art relative w-full", className)} style={{ aspectRatio: frameRatio }}>
      <div className="absolute inset-0 flex items-center justify-center" style={{ padding }}>
        <div className="art-shadow relative max-h-full max-w-full bg-white" style={{ aspectRatio: ratio, width: wide ? "100%" : "auto", height: wide ? "auto" : "100%" }}>
          {src && <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />}
        </div>
      </div>
      {hoverSrc && (
        <Image
          src={hoverSrc}
          alt=""
          aria-hidden
          fill
          sizes={sizes}
          className="object-cover opacity-0 transition-opacity duration-500 ease-[var(--ease-gallery)] group-hover/art:opacity-100"
        />
      )}
    </div>
  )
}
