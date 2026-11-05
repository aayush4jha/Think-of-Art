import "server-only"

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, (_m, text: string, href: string) => `<a href="${href}" style="color:#1b1a18">${text}</a>`)
}

/**
 * Minimal, safe Markdown → email HTML (headings, paragraphs, lists, bold,
 * italic, links). All text is escaped first; only http(s) and relative links
 * survive, so admin-authored content can't inject markup.
 */
export function markdownToEmailHtml(md: string): string {
  const out: string[] = []
  let list: string[] | null = null
  const flush = () => {
    if (list) out.push(`<ul style="margin:0 0 14px;padding-left:20px">${list.map((li) => `<li style="margin:0 0 6px">${li}</li>`).join("")}</ul>`)
    list = null
  }
  for (const block of md.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    for (const line of block.split("\n")) {
      const t = line.trim()
      if (/^[-*] /.test(t)) {
        ;(list ??= []).push(inline(t.slice(2)))
        continue
      }
      flush()
      if (!t) continue
      const h = t.match(/^(#{1,3}) (.+)$/)
      if (h) out.push(`<p style="margin:18px 0 8px;font:400 ${h[1]!.length === 1 ? 24 : 20}px/1.3 Georgia,serif;color:#1b1a18">${inline(h[2]!)}</p>`)
      else out.push(`<p style="margin:0 0 14px">${inline(t)}</p>`)
    }
    flush()
  }
  return out.join("\n")
}
