"use client"

import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

type Img = { id: string; url: string; alt_text: string | null; width: number | null; height: number | null }

export function ArtworkGallery({ images, title }: { images: Img[]; title: string }) {
  const [index, setIndex] = useState(0)
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null)
  const [full, setFull] = useState(false)
  const img = images[index]
  if (!img) return <div className="art-frame aspect-square" />

  const ratio = img.width && img.height ? img.width / img.height : 1
  const go = (d: number) => setIndex((i) => (i + d + images.length) % images.length)

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setLens({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }

  return (
    <div className="flex flex-col-reverse gap-4 lg:flex-row">
      {images.length > 1 && (
        <div className="scrollbar-none flex gap-2.5 overflow-x-auto lg:w-[76px] lg:shrink-0 lg:flex-col" role="tablist" aria-label="Artwork views">
          {images.map((im, i) => (
            <button
              key={im.id}
              role="tab"
              aria-selected={i === index}
              aria-label={im.alt_text ?? `View ${i + 1}`}
              onClick={() => setIndex(i)}
              className={cn("relative aspect-square w-[68px] shrink-0 overflow-hidden bg-wall transition lg:w-full", i === index ? "ring-1 ring-ink ring-offset-2 ring-offset-paper" : "opacity-70 hover:opacity-100")}
            >
              <Image src={im.url} alt="" fill sizes="76px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="relative min-w-0 flex-1">
        <div
          className="art-frame relative flex aspect-[4/4.2] cursor-zoom-in items-center justify-center p-[7%] sm:aspect-[4/3.6]"
          onMouseMove={onMove}
          onMouseLeave={() => setLens(null)}
          onClick={() => setFull(true)}
        >
          <div className="art-shadow relative max-h-full max-w-full" style={{ aspectRatio: ratio, width: ratio >= 1 ? "100%" : "auto", height: ratio >= 1 ? "auto" : "100%" }}>
            <Image src={img.url} alt={img.alt_text ?? title} fill priority={index === 0} sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
            {lens && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 hidden bg-no-repeat lg:block"
                style={{ backgroundImage: `url(${img.url})`, backgroundSize: "260%", backgroundPosition: `${lens.x}% ${lens.y}%` }}
              />
            )}
          </div>
          <span className="pointer-events-none absolute right-3 bottom-3 hidden items-center gap-1.5 bg-paper/90 px-2.5 py-1.5 text-[11px] text-stone lg:flex">
            <ZoomIn className="size-3.5" /> Hover to zoom · click for full screen
          </span>
        </div>
        <button onClick={() => setFull(true)} className="absolute top-3 right-3 grid size-9 place-items-center bg-paper/90 lg:hidden" aria-label="View full screen">
          <Expand className="size-4" />
        </button>
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} className="absolute top-1/2 left-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-paper/80 lg:hidden" aria-label="Previous view"><ChevronLeft className="size-5" /></button>
            <button onClick={() => go(1)} className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-paper/80 lg:hidden" aria-label="Next view"><ChevronRight className="size-5" /></button>
          </>
        )}
      </div>

      <Lightbox open={full} onOpenChange={setFull} images={images} index={index} setIndex={setIndex} title={title} />
    </div>
  )
}

function Lightbox({ open, onOpenChange, images, index, setIndex, title }: { open: boolean; onOpenChange: (o: boolean) => void; images: Img[]; index: number; setIndex: (i: number) => void; title: string }) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const img = images[index]!

  const reset = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])
  const show = useCallback((i: number) => {
    reset()
    setIndex(i)
  }, [reset, setIndex])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") show((index + 1) % images.length)
      if (e.key === "ArrowLeft") show((index - 1 + images.length) % images.length)
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(z + 0.5, 4))
      if (e.key === "-") setZoom((z) => Math.max(z - 0.5, 1))
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, index, images.length, show])

  return (
    <Dialog open={open} onOpenChange={(o) => { reset(); onOpenChange(o) }}>
      <DialogContent showCloseButton={false} className="h-dvh max-h-none w-screen max-w-none rounded-none border-0 bg-paper p-0 sm:max-w-none">
        <DialogTitle className="sr-only">{title} — full screen view</DialogTitle>
        <div className="absolute top-0 right-0 left-0 z-10 flex items-center justify-between p-4">
          <p className="text-sm text-stone">{index + 1} / {images.length}</p>
          <div className="flex gap-1">
            <button onClick={() => setZoom((z) => Math.max(z - 0.5, 1))} className="grid size-10 place-items-center hover:bg-muted" aria-label="Zoom out"><ZoomOut className="size-5" /></button>
            <button onClick={() => setZoom((z) => Math.min(z + 0.5, 4))} className="grid size-10 place-items-center hover:bg-muted" aria-label="Zoom in"><ZoomIn className="size-5" /></button>
            <button onClick={() => onOpenChange(false)} className="grid size-10 place-items-center hover:bg-muted" aria-label="Close"><X className="size-5" /></button>
          </div>
        </div>
        <div
          className={cn("relative h-full w-full touch-none overflow-hidden", zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
          onClick={() => zoom === 1 && setZoom(2.5)}
          onPointerDown={(e) => zoom > 1 && (drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y })}
          onPointerMove={(e) => drag.current && setPan({ x: drag.current.px + (e.clientX - drag.current.x) / zoom, y: drag.current.py + (e.clientY - drag.current.y) / zoom })}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
          onDoubleClick={reset}
          onWheel={(e) => setZoom((z) => Math.min(Math.max(z - e.deltaY * 0.002, 1), 4))}
        >
          <div className="absolute inset-0 p-6 pt-16 sm:p-16 transition-transform duration-150" style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)` }}>
            <div className="relative h-full w-full">
              <Image src={img.url} alt={img.alt_text ?? title} fill sizes="100vw" quality={90} className="object-contain" />
            </div>
          </div>
        </div>
        {images.length > 1 && (
          <>
            <button onClick={() => show((index - 1 + images.length) % images.length)} className="absolute top-1/2 left-3 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-paper/90 shadow" aria-label="Previous"><ChevronLeft /></button>
            <button onClick={() => show((index + 1) % images.length)} className="absolute top-1/2 right-3 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-paper/90 shadow" aria-label="Next"><ChevronRight /></button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
