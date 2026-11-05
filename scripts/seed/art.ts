/**
 * Procedural artwork generators for DEMO SEED DATA ONLY.
 * Each generator returns an SVG string; seed-demo.ts rasterises it with sharp.
 */

export type Rng = () => number

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!
const range = (rng: Rng, min: number, max: number) => min + rng() * (max - min)
const f = (n: number) => n.toFixed(1)

export const PALETTES = {
  ochre: ["#e9dcc3", "#c8883a", "#9c4a1f", "#3d2a1f", "#e3b04b"],
  indigo: ["#ebe6dc", "#2c3e6b", "#5b7bb0", "#c9a66b", "#1b2238"],
  monsoon: ["#dfe3dc", "#6f8f8a", "#3e5c5a", "#c7b89a", "#24332f"],
  vermilion: ["#f1e7da", "#b3361e", "#e08a3a", "#2a1c17", "#d9b38c"],
  dusk: ["#f0d9c4", "#d98b6a", "#8c4a5e", "#3b2c4a", "#f4b88a"],
  sage: ["#eef0e6", "#9aae8c", "#5f7d5a", "#d8c9a6", "#2f3b2c"],
  terracotta: ["#efe2d0", "#c0683f", "#8e3b25", "#e8b28b", "#3a2219"],
  noir: ["#ede9e2", "#1c1b19", "#8a857b", "#c8bfae", "#4a4741"],
  lotus: ["#f5e9e6", "#d98ba0", "#a64b6a", "#f2c6a0", "#4a2a3a"],
  teal: ["#e8efec", "#2e7a78", "#9cc7c0", "#d6a35a", "#173a3a"],
  saffron: ["#fbf1dc", "#e3982e", "#c4501f", "#7a2e1c", "#f6d27a"],
  slate: ["#e6e8ea", "#5d6b78", "#9aa6b1", "#2d3640", "#c9b8a0"],
} as const

export type PaletteName = keyof typeof PALETTES

function grain(id = "grain", opacity = 0.09) {
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0" result="g"/>
    <feComponentTransfer in="g"><feFuncA type="linear" slope="${opacity}"/></feComponentTransfer>
  </filter>`
}

function rough(id = "rough", scale = 6, freq = 0.02) {
  return `<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${scale}"/></filter>`
}

function wrap(w: number, h: number, defs: string, body: string, ground: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${grain()}${defs}</defs>
  <rect width="${w}" height="${h}" fill="${ground}"/>
  ${body}
  <rect width="${w}" height="${h}" filter="url(#grain)" opacity="1"/>
</svg>`
}

/** Smooth ridge line path across the width (sum of sines) */
function ridge(rng: Rng, w: number, baseY: number, amp: number, h: number) {
  const k1 = range(rng, 0.5, 1.6), k2 = range(rng, 2, 4.5), k3 = range(rng, 6, 11)
  const p1 = rng() * 6, p2 = rng() * 6, p3 = rng() * 6
  const steps = 48
  let d = `M0 ${h} L0 ${f(baseY)}`
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * w
    const t = (i / steps) * Math.PI * 2
    const y = baseY - amp * (0.6 * Math.sin(t * k1 + p1) + 0.3 * Math.sin(t * k2 + p2) + 0.1 * Math.sin(t * k3 + p3))
    d += ` L${f(x)} ${f(y)}`
  }
  return d + ` L${w} ${h} Z`
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function lightest(colors: readonly string[]) {
  return [...colors].sort((a, b) => luminance(b) - luminance(a))[0]!
}

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return "#" + pa.map((v, i) => Math.round(v + (pb[i]! - v) * t).toString(16).padStart(2, "0")).join("")
}

// ---------------------------------------------------------------------------

export function colorField(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const ground = pal[0]!
  const bands = 2 + Math.floor(rng() * 2)
  const margin = w * range(rng, 0.07, 0.11)
  const gap = h * 0.035
  const avail = h - margin * 2 - gap * (bands - 1)
  const weights = Array.from({ length: bands }, () => range(rng, 0.6, 1.4))
  const total = weights.reduce((a, b) => a + b, 0)
  let y = margin
  let body = ""
  const cols = [pal[1]!, pal[2]!, pal[4]!, pal[3]!]
  weights.forEach((wt, i) => {
    const bh = (avail * wt) / total
    const c = cols[i % cols.length]!
    body += `<rect x="${f(margin)}" y="${f(y)}" width="${f(w - margin * 2)}" height="${f(bh)}" fill="${c}" opacity="${range(rng, 0.82, 0.95).toFixed(2)}" filter="url(#soft)"/>`
    body += `<rect x="${f(margin + 10)}" y="${f(y + 10)}" width="${f(w - margin * 2 - 20)}" height="${f(bh - 20)}" fill="${mix(c, ground, 0.15)}" opacity="0.35" filter="url(#soft)"/>`
    y += bh + gap
  })
  const defs = `<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" seed="${Math.floor(rng() * 99)}"/><feDisplacementMap in="SourceGraphic" scale="18"/><feGaussianBlur stdDeviation="5"/></filter>`
  return wrap(w, h, defs, body, mix(ground, pal[3]!, 0.25))
}

export function horizon(rng: Rng, w: number, h: number, pal: readonly string[], opts: { water?: boolean } = {}) {
  const skyTop = mix(pal[0]!, pal[2]!, 0.15)
  const skyBottom = mix(pal[0]!, pal[4]!, 0.45)
  const sunColor = lightest(pal.slice(1))
  const sunR = w * range(rng, 0.05, 0.09)
  const sunX = w * range(rng, 0.25, 0.75)
  const sunY = h * range(rng, 0.2, 0.38)
  const defs = `
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="1" stop-color="${skyBottom}"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="${sunColor}" stop-opacity="0.8"/><stop offset="1" stop-color="${sunColor}" stop-opacity="0"/></radialGradient>
    ${rough("rough", 5, 0.03)}`
  let body = `<rect width="${w}" height="${h}" fill="url(#sky)"/>`
  body += `<circle cx="${f(sunX)}" cy="${f(sunY)}" r="${f(sunR * 3)}" fill="url(#glow)"/>`
  body += `<circle cx="${f(sunX)}" cy="${f(sunY)}" r="${f(sunR)}" fill="${mix(sunColor, "#ffffff", 0.3)}"/>`
  const layers = 4 + Math.floor(rng() * 2)
  const horizonY = opts.water ? h * 0.66 : h
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1)
    const baseY = (opts.water ? h * 0.42 : h * 0.4) + t * (horizonY - (opts.water ? h * 0.46 : h * 0.4)) * 0.9
    const color = mix(mix(pal[2]!, skyBottom, 0.55), pal[3]!, t)
    body += `<path d="${ridge(rng, w, baseY, h * range(rng, 0.04, 0.1) * (1 - t * 0.4), opts.water ? horizonY : h)}" fill="${color}" filter="url(#rough)"/>`
  }
  if (opts.water) {
    body += `<rect y="${f(horizonY)}" width="${w}" height="${f(h - horizonY)}" fill="${mix(pal[1]!, skyBottom, 0.4)}"/>`
    for (let i = 0; i < 14; i++) {
      const y = horizonY + (i / 14) * (h - horizonY)
      body += `<rect x="${f(sunX - sunR * (1.4 - i * 0.05))}" y="${f(y)}" width="${f(sunR * 2 * (1.4 - i * 0.05))}" height="${f(2 + i * 0.4)}" fill="${sunColor}" opacity="${(0.5 - i * 0.03).toFixed(2)}"/>`
    }
  }
  return wrap(w, h, defs, body, skyTop)
}

export function geometric(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const cols = 3 + Math.floor(rng() * 2)
  const cell = w / cols
  const rows = Math.ceil(h / cell)
  const colors = pal.slice(1)
  let body = ""
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cell, y = r * cell
      const bg = pick(rng, [pal[0]!, ...colors])
      const fg = pick(rng, colors.filter((k) => k !== bg).concat(pal[0]!))
      body += `<rect x="${f(x)}" y="${f(y)}" width="${f(cell + 0.5)}" height="${f(cell + 0.5)}" fill="${bg}"/>`
      const motif = Math.floor(rng() * 6)
      const rot = Math.floor(rng() * 4) * 90
      const cx = x + cell / 2, cy = y + cell / 2
      const g = `transform="rotate(${rot} ${f(cx)} ${f(cy)})"`
      if (motif === 0) body += `<path ${g} d="M${f(x)} ${f(y)} A${f(cell)} ${f(cell)} 0 0 1 ${f(x + cell)} ${f(y + cell)} L${f(x)} ${f(y + cell)} Z" fill="${fg}"/>`
      else if (motif === 1) body += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(cell * 0.36)}" fill="${fg}"/>`
      else if (motif === 2) body += `<path ${g} d="M${f(x)} ${f(cy)} A${f(cell / 2)} ${f(cell / 2)} 0 0 1 ${f(x + cell)} ${f(cy)} Z" fill="${fg}"/>`
      else if (motif === 3) body += `<path ${g} d="M${f(x)} ${f(y)} L${f(x + cell)} ${f(y)} L${f(x)} ${f(y + cell)} Z" fill="${fg}"/>`
      else if (motif === 4) body += `<rect x="${f(x + cell * 0.25)}" y="${f(y + cell * 0.25)}" width="${f(cell * 0.5)}" height="${f(cell * 0.5)}" fill="${fg}"/>`
      else body += `<g ${g}><circle cx="${f(x)}" cy="${f(y)}" r="${f(cell * 0.5)}" fill="${fg}"/><circle cx="${f(x + cell)}" cy="${f(y + cell)}" r="${f(cell * 0.5)}" fill="${fg}"/></g>`
    }
  }
  return wrap(w, h, "", body, pal[0]!)
}

export function arcs(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const cx = w / 2
  const baseY = h * range(rng, 0.72, 0.82)
  const n = 4 + Math.floor(rng() * 3)
  const maxR = Math.min(w * 0.42, baseY * 0.8)
  const band = maxR / (n + 1)
  let body = `<rect y="${f(baseY)}" width="${w}" height="${f(h - baseY)}" fill="${mix(pal[0]!, pal[3]!, 0.35)}"/>`
  for (let i = 0; i < n; i++) {
    const r = maxR - i * band
    body += `<path d="M${f(cx - r)} ${f(baseY)} A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(baseY)} Z" fill="${pal[1 + (i % 4)]}"/>`
  }
  if (rng() > 0.4) body += `<circle cx="${f(w * range(rng, 0.2, 0.8))}" cy="${f(h * 0.18)}" r="${f(w * 0.06)}" fill="${pal[4]}"/>`
  return wrap(w, h, "", body, pal[0]!)
}

export function gestural(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const defs = rough("rough", 14, 0.04)
  let body = ""
  const strokes = 26 + Math.floor(rng() * 24)
  for (let i = 0; i < strokes; i++) {
    const x1 = rng() * w, y1 = rng() * h
    const ang = rng() * Math.PI * 2
    const len = range(rng, 0.15, 0.6) * w
    const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len
    const cx = (x1 + x2) / 2 + range(rng, -0.2, 0.2) * w, cy = (y1 + y2) / 2 + range(rng, -0.2, 0.2) * h
    const sw = range(rng, 0.01, 0.07) * w
    const c = pick(rng, pal.slice(1))
    body += `<path d="M${f(x1)} ${f(y1)} Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}" stroke="${c}" stroke-width="${f(sw)}" stroke-linecap="round" fill="none" opacity="${range(rng, 0.55, 0.92).toFixed(2)}" filter="url(#rough)"/>`
  }
  for (let i = 0; i < 18; i++) {
    body += `<circle cx="${f(rng() * w)}" cy="${f(rng() * h)}" r="${f(range(rng, 2, 9))}" fill="${pick(rng, pal.slice(1))}" opacity="0.8"/>`
  }
  return wrap(w, h, defs, body, pal[0]!)
}

export function botanical(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const defs = rough("rough", 3, 0.05)
  let body = ""
  const stems = 3 + Math.floor(rng() * 3)
  for (let s = 0; s < stems; s++) {
    const x0 = w * range(rng, 0.2, 0.8), y0 = h * 1.02
    const x1 = x0 + range(rng, -0.25, 0.25) * w, y1 = h * range(rng, 0.08, 0.3)
    const color = pick(rng, [pal[2]!, pal[3]!, pal[4]!, pal[1]!])
    body += `<path d="M${f(x0)} ${f(y0)} Q${f((x0 + x1) / 2 + range(rng, -80, 80))} ${f((y0 + y1) / 2)} ${f(x1)} ${f(y1)}" stroke="${mix(color, "#000000", 0.25)}" stroke-width="3" fill="none"/>`
    const leaves = 7 + Math.floor(rng() * 6)
    for (let l = 0; l < leaves; l++) {
      const t = (l + 1) / (leaves + 1)
      const lx = x0 + (x1 - x0) * t, ly = y0 + (y1 - y0) * t
      const side = l % 2 === 0 ? 1 : -1
      const lw = w * range(rng, 0.05, 0.1) * (1.2 - t * 0.5), lh = lw * 0.38
      const ang = side * range(rng, 25, 60) - 90
      body += `<ellipse cx="${f(lx + side * lw * 0.55)}" cy="${f(ly)}" rx="${f(lw * 0.55)}" ry="${f(lh)}" transform="rotate(${f(ang + 90)} ${f(lx)} ${f(ly)})" fill="${mix(color, pal[0]!, range(rng, 0, 0.3))}" opacity="0.9" filter="url(#rough)"/>`
    }
    if (rng() > 0.4) {
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2
        body += `<ellipse cx="${f(x1 + Math.cos(a) * 18)}" cy="${f(y1 + Math.sin(a) * 18)}" rx="20" ry="11" transform="rotate(${f((a * 180) / Math.PI)} ${f(x1 + Math.cos(a) * 18)} ${f(y1 + Math.sin(a) * 18)})" fill="${pal[1]}"/>`
      }
      body += `<circle cx="${f(x1)}" cy="${f(y1)}" r="9" fill="${pal[4]}"/>`
    }
  }
  return wrap(w, h, defs, body, pal[0]!)
}

/** Warli-inspired figures: white pigment on an earth ground */
export function folk(rng: Rng, w: number, h: number) {
  const ground = pick(rng, ["#8e3b25", "#7a3a22", "#6b3420", "#9a4a2a"])
  const ink = "#f3ead8"
  const defs = rough("rough", 2.5, 0.08)
  let body = ""
  const figure = (x: number, y: number, s: number, armUp: boolean) => {
    const head = `<circle cx="${f(x)}" cy="${f(y - s * 1.05)}" r="${f(s * 0.22)}" fill="${ink}"/>`
    const upper = `<path d="M${f(x - s * 0.32)} ${f(y - s * 0.78)} L${f(x + s * 0.32)} ${f(y - s * 0.78)} L${f(x)} ${f(y - s * 0.4)} Z" fill="${ink}"/>`
    const lower = `<path d="M${f(x)} ${f(y - s * 0.4)} L${f(x - s * 0.3)} ${f(y)} L${f(x + s * 0.3)} ${f(y)} Z" fill="${ink}"/>`
    const ay = armUp ? -1.1 : -0.35
    const arms = `<path d="M${f(x - s * 0.3)} ${f(y - s * 0.74)} L${f(x - s * 0.55)} ${f(y + s * ay * 0.5)} M${f(x + s * 0.3)} ${f(y - s * 0.74)} L${f(x + s * 0.55)} ${f(y + s * ay * 0.5)}" stroke="${ink}" stroke-width="${f(s * 0.06)}" stroke-linecap="round"/>`
    const legs = `<path d="M${f(x - s * 0.2)} ${f(y)} L${f(x - s * 0.32)} ${f(y + s * 0.5)} M${f(x + s * 0.2)} ${f(y)} L${f(x + s * 0.36)} ${f(y + s * 0.5)}" stroke="${ink}" stroke-width="${f(s * 0.06)}" stroke-linecap="round"/>`
    return head + upper + lower + arms + legs
  }
  // tarpa dance circle
  const cx = w / 2, cy = h * 0.55, R = Math.min(w, h) * 0.3
  const n = 18
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    body += figure(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.85, Math.min(w, h) * 0.045, i % 2 === 0)
  }
  body += figure(cx, cy, Math.min(w, h) * 0.07, true)
  // sun & trees & border
  body += `<circle cx="${f(w * 0.15)}" cy="${f(h * 0.14)}" r="${f(w * 0.05)}" fill="none" stroke="${ink}" stroke-width="4"/>`
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    body += `<line x1="${f(w * 0.15 + Math.cos(a) * w * 0.065)}" y1="${f(h * 0.14 + Math.sin(a) * w * 0.065)}" x2="${f(w * 0.15 + Math.cos(a) * w * 0.085)}" y2="${f(h * 0.14 + Math.sin(a) * w * 0.085)}" stroke="${ink}" stroke-width="3"/>`
  }
  for (let t = 0; t < 4; t++) {
    const tx = w * (0.72 + t * 0.07), ty = h * range(rng, 0.12, 0.2)
    body += `<line x1="${f(tx)}" y1="${f(ty)}" x2="${f(tx)}" y2="${f(ty + h * 0.16)}" stroke="${ink}" stroke-width="3"/>`
    for (let b = 0; b < 6; b++) body += `<path d="M${f(tx)} ${f(ty + b * 14)} l${b % 2 ? 22 : -22} -12" stroke="${ink}" stroke-width="2.5"/>`
  }
  body += `<rect x="18" y="18" width="${w - 36}" height="${h - 36}" fill="none" stroke="${ink}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>`
  return wrap(w, h, defs, `<g filter="url(#rough)">${body}</g>`, ground)
}

export function mandala(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const cx = w / 2, cy = h / 2
  const R = Math.min(w, h) * 0.44
  const rings = 6
  let body = `<circle cx="${cx}" cy="${cy}" r="${f(R * 1.04)}" fill="${pal[3]}" opacity="0.6"/>`
  for (let r = 0; r < rings; r++) {
    const rad = R * (1 - r / rings)
    const petals = 8 + r * 4 - (r % 2) * 2
    const color = pal[1 + (r % 4)]!
    const pr = (rad * Math.PI) / petals
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * 360
      body += `<ellipse cx="${cx}" cy="${f(cy - rad + pr)}" rx="${f(pr * 0.7)}" ry="${f(pr * 1.1)}" transform="rotate(${f(a)} ${cx} ${cy})" fill="${color}" stroke="${pal[0]}" stroke-width="1.5"/>`
    }
    body += `<circle cx="${cx}" cy="${cy}" r="${f(rad - pr * 1.9)}" fill="${r % 2 ? pal[0] : pal[3]}" opacity="0.9"/>`
  }
  body += `<circle cx="${cx}" cy="${cy}" r="${f(R * 0.08)}" fill="${pal[4]}"/>`
  return wrap(w, h, "", body, mix(pal[3]!, "#000000", 0.55))
}

export function seascape(rng: Rng, w: number, h: number, pal: readonly string[]) {
  return horizon(rng, w, h, pal, { water: true })
}

export function cityscape(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const defs = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[3]}"/><stop offset="0.7" stop-color="${pal[2]}"/><stop offset="1" stop-color="${pal[4]}"/></linearGradient>`
  let body = `<rect width="${w}" height="${h}" fill="url(#sky)"/>`
  const ground = h * 0.72
  for (let layer = 0; layer < 3; layer++) {
    let x = -10
    const shade = mix(pal[3]!, "#000000", 0.2 + layer * 0.25)
    while (x < w) {
      const bw = range(rng, 0.04, 0.11) * w
      const bh = range(rng, 0.12, 0.45) * h * (1 - layer * 0.2)
      body += `<rect x="${f(x)}" y="${f(ground - bh)}" width="${f(bw)}" height="${f(bh + h)}" fill="${shade}"/>`
      if (layer === 2) {
        for (let wy = ground - bh + 12; wy < ground - 10; wy += 16) {
          for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
            if (rng() > 0.55) body += `<rect x="${f(wx)}" y="${f(wy)}" width="5" height="7" fill="${pal[4]}" opacity="${range(rng, 0.5, 1).toFixed(2)}"/>`
          }
        }
      }
      x += bw + range(rng, 0, 6)
    }
  }
  body += `<rect y="${f(ground)}" width="${w}" height="${f(h - ground)}" fill="${mix(pal[3]!, "#000000", 0.6)}"/>`
  for (let i = 0; i < 30; i++) {
    body += `<rect x="${f(rng() * w)}" y="${f(ground + rng() * (h - ground))}" width="${f(range(rng, 10, 60))}" height="2" fill="${pal[4]}" opacity="0.5"/>`
  }
  return wrap(w, h, defs, body, pal[3]!)
}

export function inkWash(rng: Rng, w: number, h: number) {
  const defs = `${rough("rough", 8, 0.05)}<filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>`
  let body = ""
  for (let i = 0; i < 4; i++) {
    const t = i / 3
    body += `<path d="${ridge(rng, w, h * (0.35 + t * 0.35), h * 0.12, h)}" fill="#1c1b19" opacity="${(0.12 + t * 0.22).toFixed(2)}" filter="url(#blur)"/>`
    body += `<path d="${ridge(rng, w, h * (0.35 + t * 0.35), h * 0.12, h)}" fill="none" stroke="#1c1b19" stroke-width="${f(1 + t * 3)}" opacity="${(0.4 + t * 0.5).toFixed(2)}" filter="url(#rough)"/>`
  }
  body += `<circle cx="${f(w * range(rng, 0.6, 0.85))}" cy="${f(h * 0.2)}" r="${f(w * 0.05)}" fill="#a23b24" opacity="0.85"/>`
  // seal
  body += `<rect x="${f(w * 0.08)}" y="${f(h * 0.82)}" width="34" height="34" fill="#a23b24" opacity="0.9"/>`
  return wrap(w, h, defs, body, "#f2ede3")
}

export function cubistFace(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const cx = w / 2, cy = h * 0.48
  const fw = w * 0.3, fh = h * 0.34
  let body = ""
  // background planes
  for (let i = 0; i < 7; i++) {
    body += `<path d="M${f(rng() * w)} 0 L${f(rng() * w)} ${h} L${f(rng() * w)} ${h} Z" fill="${pick(rng, pal.slice(1))}" opacity="0.22"/>`
  }
  // shoulders
  body += `<path d="M${f(cx - fw * 1.6)} ${h} Q${f(cx)} ${f(cy + fh * 0.8)} ${f(cx + fw * 1.6)} ${h} Z" fill="${pal[2]}"/>`
  body += `<rect x="${f(cx - fw * 0.28)}" y="${f(cy + fh * 0.6)}" width="${f(fw * 0.56)}" height="${f(fh * 0.6)}" fill="${mix(pal[4]!, "#000000", 0.15)}"/>`
  // face halves
  body += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(fw)}" ry="${f(fh)}" fill="${pal[4]}"/>`
  body += `<path d="M${f(cx)} ${f(cy - fh)} A${f(fw)} ${f(fh)} 0 0 1 ${f(cx)} ${f(cy + fh)} Z" fill="${mix(pal[4]!, pal[1]!, 0.45)}"/>`
  // hair
  body += `<path d="M${f(cx - fw * 1.05)} ${f(cy - fh * 0.1)} Q${f(cx - fw)} ${f(cy - fh * 1.35)} ${f(cx + fw * 0.2)} ${f(cy - fh * 1.08)} Q${f(cx + fw * 1.1)} ${f(cy - fh)} ${f(cx + fw * 1.05)} ${f(cy - fh * 0.2)} L${f(cx + fw * 0.7)} ${f(cy - fh * 0.75)} L${f(cx - fw * 0.8)} ${f(cy - fh * 0.7)} Z" fill="${pal[3]}"/>`
  // eyes
  const eye = (ex: number, color: string) =>
    `<path d="M${f(ex - fw * 0.22)} ${f(cy - fh * 0.12)} Q${f(ex)} ${f(cy - fh * 0.28)} ${f(ex + fw * 0.22)} ${f(cy - fh * 0.12)} Q${f(ex)} ${f(cy + fh * 0.02)} ${f(ex - fw * 0.22)} ${f(cy - fh * 0.12)} Z" fill="${pal[0]}"/><circle cx="${f(ex)}" cy="${f(cy - fh * 0.13)}" r="${f(fw * 0.07)}" fill="${color}"/>`
  body += eye(cx - fw * 0.42, pal[3]!) + eye(cx + fw * 0.4, pal[3]!)
  // nose & lips
  body += `<path d="M${f(cx + fw * 0.02)} ${f(cy - fh * 0.05)} L${f(cx - fw * 0.12)} ${f(cy + fh * 0.32)} L${f(cx + fw * 0.08)} ${f(cy + fh * 0.34)}" stroke="${pal[3]}" stroke-width="5" fill="none" stroke-linejoin="round"/>`
  body += `<path d="M${f(cx - fw * 0.22)} ${f(cy + fh * 0.55)} Q${f(cx)} ${f(cy + fh * 0.45)} ${f(cx + fw * 0.22)} ${f(cy + fh * 0.55)} Q${f(cx)} ${f(cy + fh * 0.72)} ${f(cx - fw * 0.22)} ${f(cy + fh * 0.55)} Z" fill="${pal[1]}"/>`
  // bindi
  body += `<circle cx="${f(cx)}" cy="${f(cy - fh * 0.38)}" r="${f(fw * 0.045)}" fill="${pal[1]}"/>`
  return wrap(w, h, "", body, pal[0]!)
}

export function flowField(rng: Rng, w: number, h: number, pal: readonly string[]) {
  let body = ""
  const lines = 260
  const k1 = range(rng, 1.5, 3.5), k2 = range(rng, 1.5, 3.5), ph = rng() * 6
  for (let i = 0; i < lines; i++) {
    let x = rng() * w, y = rng() * h
    let d = `M${f(x)} ${f(y)}`
    for (let s = 0; s < 40; s++) {
      const a = Math.sin((x / w) * k1 * Math.PI + ph) * Math.PI + Math.cos((y / h) * k2 * Math.PI) * Math.PI
      x += Math.cos(a) * 9
      y += Math.sin(a) * 9
      d += ` L${f(x)} ${f(y)}`
    }
    body += `<path d="${d}" stroke="${pick(rng, pal.slice(1))}" stroke-width="${f(range(rng, 0.8, 2.6))}" fill="none" opacity="${range(rng, 0.45, 0.9).toFixed(2)}" stroke-linecap="round"/>`
  }
  return wrap(w, h, "", body, mix(pal[0]!, "#000000", rng() > 0.5 ? 0.85 : 0))
}

export function photoMinimal(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const defs = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(pal[2]!, "#ffffff", 0.5)}"/><stop offset="0.55" stop-color="${mix(pal[0]!, pal[4]!, 0.3)}"/><stop offset="0.56" stop-color="${mix(pal[1]!, "#000000", 0.2)}"/><stop offset="1" stop-color="${mix(pal[3]!, "#000000", 0.1)}"/></linearGradient>
    <filter id="mist"><feGaussianBlur stdDeviation="12"/></filter>`
  let body = `<rect width="${w}" height="${h}" fill="url(#sky)"/>`
  body += `<rect y="${f(h * 0.52)}" width="${w}" height="${f(h * 0.08)}" fill="#ffffff" opacity="0.35" filter="url(#mist)"/>`
  if (rng() > 0.3) {
    const px = w * range(rng, 0.3, 0.7)
    body += `<rect x="${f(px)}" y="${f(h * 0.4)}" width="4" height="${f(h * 0.25)}" fill="#1c1b19" opacity="0.85"/>`
    body += `<rect x="${f(px - 40)}" y="${f(h * 0.62)}" width="84" height="3" fill="#1c1b19" opacity="0.8"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${grain("grain", 0.06)}${defs}</defs>${body}<rect width="${w}" height="${h}" filter="url(#grain)"/></svg>`
}

export function sculpture(rng: Rng, w: number, h: number, pal: readonly string[]) {
  const bronze = pick(rng, [["#3a2a1c", "#a8763e", "#e2b878"], ["#2b2b2b", "#7c7c7c", "#d9d9d9"], ["#3d2415", "#9c5a2e", "#e7a56b"]])
  const defs = `
    <radialGradient id="ball" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="${bronze[2]}"/><stop offset="0.55" stop-color="${bronze[1]}"/><stop offset="1" stop-color="${bronze[0]}"/></radialGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(pal[0]!, "#ffffff", 0.3)}"/><stop offset="1" stop-color="${mix(pal[0]!, "#000000", 0.08)}"/></linearGradient>
    <linearGradient id="plinth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9e5dd"/><stop offset="1" stop-color="#cfc9be"/></linearGradient>
    <filter id="shadow"><feGaussianBlur stdDeviation="14"/></filter>`
  let body = `<rect width="${w}" height="${h}" fill="url(#wall)"/>`
  const plinthTop = h * 0.7
  body += `<rect x="${f(w * 0.3)}" y="${f(plinthTop)}" width="${f(w * 0.4)}" height="${f(h - plinthTop)}" fill="url(#plinth)"/>`
  body += `<ellipse cx="${f(w / 2)}" cy="${f(plinthTop + 4)}" rx="${f(w * 0.14)}" ry="10" fill="#000" opacity="0.25" filter="url(#shadow)"/>`
  let y = plinthTop
  const stones = 3 + Math.floor(rng() * 3)
  for (let i = 0; i < stones; i++) {
    const rx = w * range(rng, 0.07, 0.13) * (1 - i * 0.12)
    const ry = rx * range(rng, 0.45, 0.7)
    y -= ry
    const x = w / 2 + range(rng, -0.02, 0.02) * w
    body += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#ball)"/>`
    y -= ry * 0.92
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${grain("grain", 0.05)}${defs}</defs>${body}<rect width="${w}" height="${h}" filter="url(#grain)"/></svg>`
}

export type GeneratorName =
  | "colorField" | "horizon" | "geometric" | "arcs" | "gestural" | "botanical" | "folk" | "mandala"
  | "seascape" | "cityscape" | "inkWash" | "cubistFace" | "flowField" | "photoMinimal" | "sculpture"

export function generate(name: GeneratorName, seed: number, w: number, h: number, palette: PaletteName): string {
  const rng = mulberry32(seed)
  const pal = PALETTES[palette]
  switch (name) {
    case "colorField": return colorField(rng, w, h, pal)
    case "horizon": return horizon(rng, w, h, pal)
    case "geometric": return geometric(rng, w, h, pal)
    case "arcs": return arcs(rng, w, h, pal)
    case "gestural": return gestural(rng, w, h, pal)
    case "botanical": return botanical(rng, w, h, pal)
    case "folk": return folk(rng, w, h)
    case "mandala": return mandala(rng, w, h, pal)
    case "seascape": return seascape(rng, w, h, pal)
    case "cityscape": return cityscape(rng, w, h, pal)
    case "inkWash": return inkWash(rng, w, h)
    case "cubistFace": return cubistFace(rng, w, h, pal)
    case "flowField": return flowField(rng, w, h, pal)
    case "photoMinimal": return photoMinimal(rng, w, h, pal)
    case "sculpture": return sculpture(rng, w, h, pal)
  }
}

/**
 * "View in a room": the artwork hung above a 2 m sofa at true relative scale.
 */
export function roomMockup(opts: { artW: number; artH: number; widthCm: number; heightCm: number; framed: boolean; wall: string; seed: number }) {
  const W = 1600, H = 1200
  const rng = mulberry32(opts.seed)
  const pxPerCm = (W * 0.46) / 200 // sofa is 200cm wide and spans 46% of the frame
  let aw = opts.widthCm * pxPerCm, ah = opts.heightCm * pxPerCm
  const maxH = H * 0.42, maxW = W * 0.62
  const scale = Math.min(1, maxH / ah, maxW / aw)
  aw *= scale
  ah *= scale
  const floorY = H * 0.82
  const sofaTop = floorY - 86 * pxPerCm
  const artY = sofaTop - 25 * pxPerCm - ah
  const artX = (W - aw) / 2
  const frame = opts.framed ? Math.max(8, 3 * pxPerCm) : 0
  const sofa = pick(rng, ["#6b6458", "#3f4a44", "#8a7a66", "#2f3438"])
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(opts.wall, "#ffffff", 0.25)}"/><stop offset="1" stop-color="${mix(opts.wall, "#000000", 0.07)}"/></linearGradient>
      <filter id="sh" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
      ${grain("grain", 0.04)}
    </defs>
    <rect width="${W}" height="${H}" fill="url(#w)"/>
    <rect y="${f(floorY)}" width="${W}" height="${f(H - floorY)}" fill="#b89a78"/>
    <rect y="${f(floorY)}" width="${W}" height="6" fill="#000" opacity="0.12"/>
    <rect x="${f(artX - frame + 6)}" y="${f(artY - frame + 14)}" width="${f(aw + frame * 2)}" height="${f(ah + frame * 2)}" fill="#000" opacity="0.28" filter="url(#sh)"/>
    ${frame ? `<rect x="${f(artX - frame)}" y="${f(artY - frame)}" width="${f(aw + frame * 2)}" height="${f(ah + frame * 2)}" fill="#1f1d1a"/>` : ""}
    <image href="__ART__" x="${f(artX)}" y="${f(artY)}" width="${f(aw)}" height="${f(ah)}" preserveAspectRatio="none"/>
    <g>
      <rect x="${f(W * 0.27)}" y="${f(sofaTop + 18 * pxPerCm)}" width="${f(W * 0.46)}" height="${f(50 * pxPerCm)}" rx="18" fill="${sofa}"/>
      <rect x="${f(W * 0.27)}" y="${f(sofaTop)}" width="${f(W * 0.46)}" height="${f(40 * pxPerCm)}" rx="22" fill="${mix(sofa, "#ffffff", 0.08)}"/>
      <rect x="${f(W * 0.255)}" y="${f(sofaTop + 12 * pxPerCm)}" width="${f(16 * pxPerCm)}" height="${f(62 * pxPerCm)}" rx="14" fill="${mix(sofa, "#000000", 0.1)}"/>
      <rect x="${f(W * 0.745 - 16 * pxPerCm)}" y="${f(sofaTop + 12 * pxPerCm)}" width="${f(16 * pxPerCm)}" height="${f(62 * pxPerCm)}" rx="14" fill="${mix(sofa, "#000000", 0.1)}"/>
      <rect x="${f(W * 0.31)}" y="${f(sofaTop + 8 * pxPerCm)}" width="${f(36 * pxPerCm)}" height="${f(30 * pxPerCm)}" rx="10" fill="#e8dfd0"/>
      <rect x="${f(W * 0.69 - 36 * pxPerCm)}" y="${f(sofaTop + 8 * pxPerCm)}" width="${f(36 * pxPerCm)}" height="${f(30 * pxPerCm)}" rx="10" fill="#c9a36a"/>
      <rect x="${f(W * 0.29)}" y="${f(floorY - 8)}" width="10" height="10" fill="#2a2622"/><rect x="${f(W * 0.71 - 10)}" y="${f(floorY - 8)}" width="10" height="10" fill="#2a2622"/>
    </g>
    <g>
      <rect x="${f(W * 0.82)}" y="${f(floorY - 55 * pxPerCm)}" width="${f(26 * pxPerCm)}" height="${f(55 * pxPerCm)}" rx="6" fill="#d8cfc0"/>
      ${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${f(W * 0.82 + 13 * pxPerCm + Math.sin(i * 1.7) * 40)}" cy="${f(floorY - 55 * pxPerCm - 30 - i * 22)}" rx="${f(18 + (i % 3) * 6)}" ry="${f(46 + (i % 2) * 10)}" transform="rotate(${(i % 2 ? 1 : -1) * (20 + i * 6)} ${f(W * 0.82 + 13 * pxPerCm)} ${f(floorY - 55 * pxPerCm)})" fill="${i % 2 ? "#4f6b48" : "#5f7d56"}"/>`).join("")}
    </g>
    <rect width="${W}" height="${H}" filter="url(#grain)"/>
  </svg>`
  return { svg, width: W, height: H }
}
