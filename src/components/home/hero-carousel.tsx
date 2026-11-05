"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Pause, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Slide = {
  id: string
  eyebrow: string | null
  title: string
  subtitle: string | null
  image_url: string | null
  mobile_image_url: string | null
  cta_label: string | null
  cta_href: string | null
  theme: string
}

export function HeroCarousel({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const next = useCallback(() => setIndex((i) => (i + 1) % slides.length), [slides.length])

  useEffect(() => {
    if (paused || slides.length < 2) return
    const t = setInterval(next, 7000)
    return () => clearInterval(t)
  }, [paused, next, slides.length])

  if (slides.length === 0) return null
  const s = slides[index]!
  const dark = s.theme === "dark"

  return (
    <section aria-roledescription="carousel" aria-label="Featured" className="relative isolate overflow-hidden bg-wall">
      <div className="relative h-[78vh] max-h-[760px] min-h-[520px]">
        <AnimatePresence initial={false}>
          <motion.div
            key={s.id}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          >
            {s.image_url && (
              <picture>
                {s.mobile_image_url && <source media="(max-width: 767px)" srcSet={s.mobile_image_url} />}
                <Image src={s.image_url} alt="" fill priority={index === 0} sizes="100vw" className="object-cover" />
              </picture>
            )}
            <div className={cn("absolute inset-0", dark ? "bg-gradient-to-r from-ink/70 via-ink/35 to-transparent" : "bg-gradient-to-r from-paper/85 via-paper/45 to-transparent max-md:bg-gradient-to-t max-md:from-paper/95 max-md:via-paper/60")} />
          </motion.div>
        </AnimatePresence>

        <div className="container-page relative flex h-full items-end pb-16 md:items-center md:pb-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className={cn("max-w-xl", dark && "text-paper")}
            >
              {s.eyebrow && <p className={cn("eyebrow mb-5", dark && "text-paper/75")}>{s.eyebrow}</p>}
              <h1 className="display-xl">{s.title}</h1>
              {s.subtitle && <p className={cn("mt-5 max-w-md text-base leading-relaxed sm:text-lg", dark ? "text-paper/85" : "text-ink/75")}>{s.subtitle}</p>}
              {s.cta_href && (
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button asChild size="lg" variant={dark ? "outline" : "default"} className={dark ? "border-paper text-paper hover:bg-paper hover:text-ink" : ""}>
                    <Link href={s.cta_href}>{s.cta_label ?? "Explore"} <ArrowRight /></Link>
                  </Button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {slides.length > 1 && (
          <div className="absolute right-4 bottom-6 flex items-center gap-3 sm:right-10">
            {slides.map((sl, i) => (
              <button key={sl.id} onClick={() => setIndex(i)} aria-label={`Show slide ${i + 1}`} aria-current={i === index} className="group py-3">
                <span className={cn("block h-[2px] w-10 overflow-hidden bg-ink/20")}>
                  <span className={cn("block h-full bg-ink transition-[width] ease-linear", i === index ? (paused ? "w-full" : "w-full duration-[7000ms]") : "w-0 duration-0")} key={`${i}-${index}`} />
                </span>
              </button>
            ))}
            <button onClick={() => setPaused((p) => !p)} className="grid size-8 place-items-center text-ink/70 hover:text-ink" aria-label={paused ? "Play slideshow" : "Pause slideshow"}>
              {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
