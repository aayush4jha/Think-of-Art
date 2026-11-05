"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"

type Message = { id: string; title: string; cta_href: string | null }

export function AnnouncementBar({ messages }: { messages: Message[] }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (messages.length < 2) return
    const t = setInterval(() => setIndex((i) => (i + 1) % messages.length), 5000)
    return () => clearInterval(t)
  }, [messages.length])

  if (messages.length === 0) return null
  const m = messages[index % messages.length]!
  const content = <span className="tracking-[0.06em]">{m.title}</span>

  return (
    <div className="bg-ink text-[12px] text-paper" role="region" aria-label="Announcements">
      <div className="container-page flex h-9 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            className="truncate"
          >
            {m.cta_href ? (
              <Link href={m.cta_href} className="hover:underline underline-offset-4">
                {content}
              </Link>
            ) : (
              content
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
