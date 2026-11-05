import Link from "next/link"
import { cn } from "@/lib/utils"

export function Wordmark({ name = "Think Of Art", className }: { name?: string; className?: string }) {
  const [first, ...rest] = name.split(" ")
  const middle = rest.length > 1 ? rest.slice(0, -1).join(" ") : null
  const last = rest.length ? rest[rest.length - 1] : null
  return (
    <span className={cn("font-display text-[1.6rem] leading-none font-medium tracking-[-0.01em] text-ink", className)}>
      {first}
      {middle && <em className="mx-[0.18em] font-normal italic text-stone">{middle.toLowerCase()}</em>}
      {!middle && " "}
      {last}
    </span>
  )
}

export function Logo({ name, className }: { name?: string; className?: string }) {
  return (
    <Link href="/" aria-label={`${name ?? "Think Of Art"} — home`} className={cn("inline-flex items-center", className)}>
      <Wordmark name={name} />
    </Link>
  )
}
