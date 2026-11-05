/**
 * Demo data seeder — LOCAL DEVELOPMENT / STAGING ONLY.
 *
 *   npm run db:reset && npm run seed:demo
 *
 * Creates a catalogue of procedurally generated artworks, customers,
 * 90 days of order history (through the real place_order / payment functions),
 * reviews, collections and editorial content. Refuses to run against a
 * non-local database unless --allow-remote is passed.
 */
import { config } from "dotenv"
import { createClient } from "@supabase/supabase-js"
import sharp from "sharp"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import { generate, mulberry32, roomMockup, type PaletteName } from "./seed/art.ts"
import { SERIES, ADVISORY_REQUESTS, BLOG_POSTS, COLLECTIONS, CUSTOMERS, PALETTE_COLORS, TESTIMONIALS } from "./seed/data.ts"
import { computeQuote, type PricingLine } from "../src/lib/pricing.ts"
import { DEFAULT_SETTINGS } from "../src/lib/settings-schema.ts"
import type { Database } from "../src/types/database.ts"

config({ path: ".env.local", quiet: true })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
if (!url || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required")
if (!/127\.0\.0\.1|localhost/.test(url) && !process.argv.includes("--allow-remote")) {
  console.error(`Refusing to seed demo data into ${url}. Pass --allow-remote for a staging project.`)
  process.exit(1)
}

const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
const rng = mulberry32(20261104)
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!
const between = (a: number, b: number) => a + rng() * (b - a)
const int = (a: number, b: number) => Math.floor(between(a, b + 1))
const PASSWORD = process.env.SEED_PASSWORD ?? "ThinkOfArt#2026"
const DAY = 86_400_000

function slugify(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p
  if (error) throw new Error(`${what}: ${error.message}`)
  return data as NonNullable<T>
}

function publicUrl(bucket: string, path: string) {
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

async function upload(bucket: string, path: string, buf: Buffer, contentType = "image/jpeg") {
  const { error } = await db.storage.from(bucket).upload(path, buf, { contentType, upsert: true, cacheControl: "31536000" })
  if (error) throw new Error(`upload ${bucket}/${path}: ${error.message}`)
  return publicUrl(bucket, path)
}

async function createUser(email: string, fullName: string, createdAt?: Date) {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })
  if (error) throw new Error(`createUser ${email}: ${error.message}`)
  const id = data.user.id
  await db.from("profiles").update({ full_name: fullName, ...(createdAt ? { created_at: createdAt.toISOString() } : {}) }).eq("id", id)
  return id
}

async function main() {
  const t0 = Date.now()
  const { count } = await db.from("artworks").select("id", { count: "exact", head: true })
  if ((count ?? 0) > 0) {
    console.error("Database already has artworks. Run `npm run db:reset` first for a clean seed.")
    process.exit(1)
  }

  // ---------------------------------------------------------------- lookups
  const categories = await must(db.from("categories").select("id, slug, name, gst_rate_percent"), "categories")
  const subcategories = await must(db.from("subcategories").select("id, slug, category_id"), "subcategories")
  const terms = await must(db.from("taxonomy_terms").select("id, kind, slug"), "terms")
  const cat = (slug: string) => categories.find((c) => c.slug === slug)!
  const sub = (slug?: string) => (slug ? subcategories.find((s) => s.slug === slug)?.id ?? null : null)
  const term = (kind: string, slug: string) => terms.find((t) => t.kind === kind && t.slug === slug)?.id

  // ---------------------------------------------------------------- staff
  console.log("→ users & roles")
  const adminId = await createUser("admin@thinkofart.test", "Asha Kapoor (Admin)")
  const staffId = await createUser("staff@thinkofart.test", "Dev Patel (Operations)")
  const advisorId = await createUser("advisor@thinkofart.test", "Leela Menon (Art Advisor)")
  await must(db.from("user_roles").insert([
    { user_id: adminId, role: "admin" },
    { user_id: staffId, role: "staff" },
    { user_id: advisorId, role: "advisor" },
  ]), "roles")

  // ---------------------------------------------------------------- customers
  const customerIds: string[] = []
  for (const [i, c] of CUSTOMERS.entries()) {
    const joined = new Date(Date.now() - (95 - i * 8) * DAY)
    const id = await createUser(c.email, c.name, joined)
    customerIds.push(id)
    await must(db.from("profiles").update({ phone: `+9198${String(10000000 + i * 7919).slice(0, 8)}`, marketing_opt_in: i % 2 === 0 }).eq("id", id), "profile")
    await must(db.from("addresses").insert({
      user_id: id, label: "Home", full_name: c.name, phone: `98${String(10000000 + i * 7919).slice(0, 8)}`,
      line1: c.line1, city: c.city, state: c.state, postal_code: c.pin, is_default: true,
    }), "address")
  }

  // ---------------------------------------------------------------- artworks
  console.log("→ artworks & images (this takes a minute)")
  type SeededArtwork = { id: string; slug: string; title: string; series: string; categoryId: string; categorySlug: string; price: number; edition: string; stock: number; imageUrl: string; gst: number | null }
  const artworks: SeededArtwork[] = []
  let seed = 1

  for (const [ai, spec] of SERIES.entries()) {
    for (const [ti, title] of spec.titles.entries()) {
      const w = spec.works[ti % spec.works.length]!
      const aspect = pick(w.aspect)
      const longSide = Math.round(between(w.sizeCm[0], w.sizeCm[1]) / 5) * 5
      const widthCm = aspect >= 1 ? longSide : Math.round(longSide * aspect)
      const heightCm = aspect >= 1 ? Math.round(longSide / aspect) : longSide
      const orientation = aspect > 2 ? "panoramic" : aspect > 1.12 ? "landscape" : aspect < 0.9 ? "portrait" : "square"
      const palette = spec.palettes[ti % spec.palettes.length]! as PaletteName
      const framed = rng() < (w.framed ?? 0)
      const price = Math.round(between(w.priceRupees[0], w.priceRupees[1]) / 500) * 500 * 100
      const onSale = rng() < 0.16
      const salePrice = onSale ? Math.round((price * between(0.8, 0.9)) / 50000) * 50000 : null
      const stock = w.edition === "original" ? 1 : w.edition === "limited_edition" ? int(6, 25) : int(20, 60)
      const editionSize = w.edition === "limited_edition" ? pick([20, 25, 30, 50]) : null
      const slug = slugify(title)
      const year = 2026 - int(0, 4)
      const isSculpture = w.category === "sculptures"

      const description = [
        `${title} is ${w.edition === "original" ? "an original" : w.edition === "limited_edition" ? "a signed limited edition" : "an archival print"} from the ${spec.name} series, ${w.mediums.includes("bronze") ? "cast" : "made"} in ${year}.`,
        spec.note,
        w.edition === "original"
          ? "It is a unique work and will be shipped with a signed certificate of authenticity."
          : `Each impression is numbered and signed${editionSize ? `, from an edition of ${editionSize}` : ""}.`,
      ].join(" ")

      const art = await must(db.from("artworks").insert({
        slug, title,
        sku: `TOA-${String(seed).padStart(5, "0")}`,
        category_id: cat(w.category).id,
        subcategory_id: sub(w.subcategory),
        description,
        price_paise: price,
        sale_price_paise: salePrice,
        edition_type: w.edition,
        edition_size: editionSize,
        material: w.material,
        width_cm: widthCm, height_cm: heightCm,
        depth_cm: isSculpture ? Math.round(between(w.depthCm?.[0] ?? 15, w.depthCm?.[1] ?? 30)) : w.category === "paintings" ? 3.8 : null,
        weight_kg: isSculpture ? Math.round(between(4, 18)) : Math.round(between(1, 6) * 10) / 10,
        orientation,
        year_created: year,
        is_framed: framed,
        framing_details: framed ? "Framed in a slim black-stained teak float frame, ready to hang." : w.category === "paintings" ? "Gallery-wrapped on a 1.5\" stretcher; can be hung unframed." : "Supplied unframed with acid-free backing. Framing available on request.",
        ready_to_hang: framed || w.category === "paintings",
        has_certificate: true,
        authenticity_details: "Signed certificate of authenticity with a Think Of Art verification code.",
        shipping_details: isSculpture ? "Shipped in a custom wooden crate, fully insured." : w.category === "paintings" && !framed ? "Shipped stretched in a rigid box, or rolled in a tube for large sizes." : "Shipped flat in a reinforced box, fully insured.",
        ships_in_days: int(3, 8),
        stock_quantity: stock,
        max_per_order: w.edition === "original" ? 1 : 3,
        low_stock_threshold: w.edition === "original" ? 0 : 3,
        status: "published",
        is_featured: rng() < 0.22,
        is_bestseller: rng() < 0.12,
        is_trending: rng() < 0.18,
        view_count: int(40, 1600),
        published_at: new Date(Date.now() - int(1, 120) * DAY).toISOString(),
        created_by: adminId,
      }).select("id").single(), `artwork ${title}`)

      // --- images: main, detail crop, room view
      const pxW = aspect >= 1 ? 1600 : Math.round(1600 * aspect)
      const pxH = aspect >= 1 ? Math.round(1600 / aspect) : 1600
      const mainBuf = await sharp(Buffer.from(generate(spec.generator, seed * 97 + ai, pxW, pxH, palette))).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
      const detailBuf = await sharp(mainBuf)
        .extract({ left: Math.round(pxW * 0.2), top: Math.round(pxH * 0.2), width: Math.round(pxW * 0.5), height: Math.round(pxH * 0.5) })
        .resize(1200)
        .jpeg({ quality: 84 })
        .toBuffer()
      const room = roomMockup({ artW: pxW, artH: pxH, widthCm, heightCm, framed, wall: pick(["#ece7de", "#e6e1d6", "#efebe4", "#e3ddd2"]), seed })
      const roomBuf = await sharp(Buffer.from(room.svg.replace("__ART__", `data:image/jpeg;base64,${mainBuf.toString("base64")}`))).jpeg({ quality: 82 }).toBuffer()
      const base = `catalog/${art.id}`
      const [mainUrl, detailUrl, roomUrl] = await Promise.all([
        upload("artworks", `${base}/main.jpg`, mainBuf),
        upload("artworks", `${base}/detail.jpg`, detailBuf),
        upload("artworks", `${base}/room.jpg`, roomBuf),
      ])
      await must(db.from("artwork_images").insert([
        { artwork_id: art.id, storage_path: `${base}/main.jpg`, url: mainUrl, alt_text: title, width: pxW, height: pxH, sort_order: 0, is_primary: true },
        { artwork_id: art.id, storage_path: `${base}/room.jpg`, url: roomUrl, alt_text: `${title} shown to scale above a two-metre sofa`, width: room.width, height: room.height, sort_order: 1, is_primary: false },
        { artwork_id: art.id, storage_path: `${base}/detail.jpg`, url: detailUrl, alt_text: `Detail of ${title}`, width: 1200, height: Math.round((1200 * pxH * 0.5) / (pxW * 0.5)), sort_order: 2, is_primary: false },
      ]), "images")

      const attrTerms = [
        ...w.mediums.map((m) => term("medium", m)),
        ...w.styleTerms.map((s) => term("style", s)),
        ...w.subjectTerms.map((s) => term("subject", s)),
        ...PALETTE_COLORS[palette].slice(0, 2).map((c) => term("color", c)),
      ].filter((x): x is string => Boolean(x))
      await must(db.from("artwork_attributes").insert([...new Set(attrTerms)].map((term_id) => ({ artwork_id: art.id, term_id }))), "attributes")

      artworks.push({
        id: art.id, slug, title, series: spec.name, categoryId: cat(w.category).id, categorySlug: w.category,
        price: salePrice ?? price, edition: w.edition, stock, imageUrl: mainUrl, gst: cat(w.category).gst_rate_percent,
      })
      seed++
    }
    process.stdout.write(`  ${spec.name} ✓\n`)
  }

  // Two unpublished drafts so the admin artworks list has work in progress
  for (const [i, status] of (["draft", "draft"] as const).entries()) {
    const title = i === 0 ? "Saffron Interval" : "Untitled Study (Work in Progress)"
    const a = await must(db.from("artworks").insert({
      slug: slugify(title), title, category_id: cat("paintings").id, subcategory_id: sub("acrylic-paintings"),
      description: "Work in progress — not yet listed.", price_paise: 6_800_000, edition_type: "original", width_cm: 90, height_cm: 120,
      orientation: "portrait", year_created: 2026, material: "Canvas", stock_quantity: 1, status, 
    }).select("id").single(), "draft artwork")
    const buf = await sharp(Buffer.from(generate("colorField", 9000 + i, 1200, 1600, "saffron"))).jpeg({ quality: 85 }).toBuffer()
    const u = await upload("artworks", `catalog/${a.id}/main.jpg`, buf)
    await must(db.from("artwork_images").insert({ artwork_id: a.id, storage_path: `catalog/${a.id}/main.jpg`, url: u, width: 1200, height: 1600, is_primary: true, alt_text: title }), "draft image")
  }

  // ---------------------------------------------------------------- collections
  console.log("→ collections, banners, content")
  for (const [i, c] of COLLECTIONS.entries()) {
    const members = artworks.filter((a) => (c.pickFrom as string[]).includes(a.series)).slice(0, 10)
    const cover = members[0]?.imageUrl ?? artworks[(i * 7) % artworks.length]!.imageUrl
    const col = await must(db.from("collections").insert({
      slug: c.slug, title: c.title, subtitle: c.subtitle, description: `${c.subtitle}. Selected by our curators and refreshed every season.`,
      cover_image_url: cover, rules: c.rules, is_featured: c.featured, sort_order: i,
    }).select("id").single(), "collection")
    if (members.length) await must(db.from("collection_artworks").insert(members.map((m, k) => ({ collection_id: col.id, artwork_id: m.id, sort_order: k }))), "collection members")
  }

  // Hero banners: wide generated works
  const heroes = [
    { gen: "horizon" as const, pal: "dusk" as PaletteName, eyebrow: "The monsoon edit", title: "Art that changes the light in a room", subtitle: "Original paintings, each with a signed certificate of authenticity.", cta: "Explore originals", href: "/art/paintings", theme: "light" },
    { gen: "seascape" as const, pal: "teal" as PaletteName, eyebrow: "New this week", title: "Coastlines, in oil and silver light", subtitle: "Seascapes and long-exposure photography from the Konkan and Malabar coasts.", cta: "See new arrivals", href: "/art?sort=newest", theme: "light" },
    { gen: "inkWash" as const, pal: "noir" as PaletteName, eyebrow: "Collect with confidence", title: "Free art advisory for your space", subtitle: "Tell us about your wall. We'll shortlist works that fit your room and budget.", cta: "Talk to an advisor", href: "/advisory", theme: "light" },
  ]
  for (const [i, h] of heroes.entries()) {
    const buf = await sharp(Buffer.from(generate(h.gen, 4242 + i, 2400, 1200, h.pal))).jpeg({ quality: 84, mozjpeg: true }).toBuffer()
    const mobile = await sharp(Buffer.from(generate(h.gen, 4242 + i, 1000, 1300, h.pal))).jpeg({ quality: 82 }).toBuffer()
    await must(db.from("homepage_banners").insert({
      placement: "hero", eyebrow: h.eyebrow, title: h.title, subtitle: h.subtitle,
      image_url: await upload("cms", `banners/hero-${i + 1}.jpg`, buf),
      mobile_image_url: await upload("cms", `banners/hero-${i + 1}-mobile.jpg`, mobile),
      cta_label: h.cta, cta_href: h.href, theme: h.theme, sort_order: i,
    }), "banner")
  }
  await must(db.from("homepage_banners").insert([
    { placement: "announcement", title: "Free insured shipping across India on orders above ₹5,000", cta_href: "/shipping-policy", sort_order: 0 },
    { placement: "announcement", title: "Use WELCOME10 for 10% off your first artwork", cta_href: "/art", sort_order: 1 },
    { placement: "announcement", title: "Free art advisory — we'll shortlist works for your wall", cta_href: "/advisory", sort_order: 2 },
  ]), "announcements")

  await must(db.from("testimonials").insert(TESTIMONIALS.map((t, i) => ({ ...t, sort_order: i }))), "testimonials")

  for (const [i, p] of BLOG_POSTS.entries()) {
    const buf = await sharp(Buffer.from(generate(pick(["horizon", "colorField", "arcs", "folk"] as const), 7000 + i, 1600, 1000, pick(["dusk", "ochre", "sage", "terracotta"] as const)))).jpeg({ quality: 82 }).toBuffer()
    await must(db.from("blog_posts").insert({
      slug: p.slug, title: p.title, excerpt: p.excerpt, body_markdown: p.body, author_name: p.author, tags: p.tags,
      reading_minutes: Math.max(2, Math.round(p.body.split(/\s+/).length / 200)),
      cover_image_url: await upload("cms", `blog/${p.slug}.jpg`, buf),
      status: "published", published_at: new Date(Date.now() - (i * 11 + 3) * DAY).toISOString(), created_by: adminId,
    }), "blog")
  }

  await must(db.from("coupons").insert([
    { code: "WELCOME10", description: "10% off your first order (up to ₹2,500)", discount_type: "percentage", discount_value: 10, max_discount_paise: 250_000, first_order_only: true, per_user_limit: 1, created_by: adminId },
    { code: "FESTIVE500", description: "₹500 off orders above ₹7,500", discount_type: "fixed", discount_value: 50_000, min_cart_paise: 750_000, usage_limit: 500, expires_at: new Date(Date.now() + 45 * DAY).toISOString(), created_by: adminId },
    { code: "PRINTS15", description: "15% off limited editions & prints", discount_type: "percentage", discount_value: 15, category_id: cat("prints").id, created_by: adminId },
  ], { defaultToNull: false }), "coupons")

  // ---------------------------------------------------------------- orders history
  console.log("→ 90 days of orders")
  const settings = DEFAULT_SETTINGS
  const coupons = await must(db.from("coupons").select("*"), "coupons")
  const purchasable = () => artworks.filter((a) => a.stock > 0)
  const deliveredOrders: { orderId: string; userId: string; artworkId: string }[] = []
  const ORDER_COUNT = 46

  for (let n = 0; n < ORDER_COUNT; n++) {
    const daysAgo = Math.round((ORDER_COUNT - n) * (88 / ORDER_COUNT) + between(-1, 1))
    const placedAt = new Date(Date.now() - Math.max(0.2, daysAgo) * DAY - int(0, 36000) * 1000)
    const ci = int(0, customerIds.length - 1)
    const customer = CUSTOMERS[ci]!
    const userId = customerIds[ci]!
    const pool = purchasable()
    const prints = pool.filter((a) => a.edition !== "original")
    const items = (rng() < 0.65 ? [pick(prints)] : [pick(pool)]).concat(rng() < 0.25 ? [pick(prints)] : [])
    const unique = [...new Map(items.map((i) => [i.id, i])).values()]

    const lines: PricingLine[] = unique.map((a) => ({
      artworkId: a.id, title: a.title, unitPricePaise: a.price, quantity: 1, categoryId: a.categoryId, gstRatePercent: a.gst,
    }))
    const method: "test" | "cod" = rng() < 0.18 ? "cod" : "test"
    const delivery: "standard" | "express" = rng() < 0.15 ? "express" : "standard"
    const couponRow = rng() < 0.22 ? coupons.find((c) => c.code === "FESTIVE500") : null
    const quote = computeQuote(
      lines,
      couponRow ? { id: couponRow.id, code: couponRow.code, discountType: couponRow.discount_type, discountValue: couponRow.discount_value, maxDiscountPaise: couponRow.max_discount_paise, minCartPaise: couponRow.min_cart_paise, categoryId: couponRow.category_id } : null,
      { tax: settings.tax, shipping: settings.shipping, commerce: settings.commerce, deliveryMethod: delivery, paymentMethod: method, shippingState: customer.state }
    )
    if (quote.errors.length) continue
    const address = { full_name: customer.name, phone: "+919876543210", line1: customer.line1, city: customer.city, state: customer.state, postal_code: customer.pin, country: "IN" }
    const placed = await db.rpc("place_order", {
      p: {
        user_id: userId, email: customer.email, phone: "+919876543210", customer_name: customer.name,
        shipping_address: address, billing_address: address, delivery_method: delivery, payment_method: method,
        idempotency_key: randomUUID(), access_token_hash: createHash("sha256").update(randomBytes(16)).digest("hex"),
        coupon_id: quote.coupon?.id ?? null,
        subtotal_paise: quote.subtotalPaise, discount_paise: quote.discountPaise, shipping_paise: quote.shippingPaise,
        cod_fee_paise: quote.codFeePaise, tax_paise: quote.taxPaise, total_paise: quote.totalPaise,
        prices_include_tax: quote.pricesIncludeTax, tax_breakdown: quote.taxBreakdown, reservation_minutes: 30,
        items: quote.lines.map((l) => ({
          artwork_id: l.artworkId, quantity: l.quantity, unit_price_paise: l.unitPricePaise, line_subtotal_paise: l.lineSubtotalPaise,
          discount_paise: l.discountPaise, tax_paise: l.taxPaise, tax_rate_percent: l.taxRatePercent,
        })),
      },
    })
    if (placed.error) { console.warn("  skip order:", placed.error.message); continue }
    const orderId = (placed.data as { order_id: string }).order_id
    for (const u of unique) u.stock -= 1

    const recent = daysAgo < 3
    const outcome = n === ORDER_COUNT - 1 ? "awaiting" : rng() < 0.08 ? "cancelled" : recent ? "confirmed" : daysAgo < 8 ? "shipped" : "delivered"

    if (method === "test" && outcome !== "awaiting") {
      const providerOrderId = `seed_order_${n}`
      await must(db.from("payments").insert({ order_id: orderId, provider: "test", provider_order_id: providerOrderId, amount_paise: quote.totalPaise, status: "created" }), "payment row")
      await must(db.rpc("confirm_order_payment", {
        p_order_id: orderId, p_provider: "test", p_provider_order_id: providerOrderId, p_provider_payment_id: `seed_pay_${n}`,
        p_amount_paise: quote.totalPaise, p_method: pick(["upi", "card", "netbanking", "upi", "wallet"]),
      }), "confirm")
    }
    if (outcome === "cancelled") {
      await must(db.rpc("cancel_order", { p_order_id: orderId, p_reason: "Customer changed their mind", p_actor: staffId, p_by_customer: false }), "cancel")
      for (const u of unique) u.stock += 1
    }
    if (outcome === "shipped" || outcome === "delivered") {
      await must(db.rpc("update_order_status", { p_order_id: orderId, p_status: "processing", p_note: "Preparing your artwork", p_actor: staffId }), "processing")
      await must(db.rpc("update_order_status", { p_order_id: orderId, p_status: "packed", p_note: "Packed with corner protection and insured", p_actor: staffId }), "packed")
      await must(db.rpc("update_order_status", { p_order_id: orderId, p_status: "shipped", p_note: "Handed to Blue Dart", p_actor: staffId }), "shipped")
      const awb = `BD${String(70000000 + n * 1373)}`
      await must(db.from("shipments").insert({
        order_id: orderId, provider: "manual", courier_name: "Blue Dart", tracking_number: awb,
        tracking_url: `https://www.bluedart.com/tracking?awb=${awb}`, status: outcome === "delivered" ? "delivered" : "in_transit",
        shipped_at: new Date(placedAt.getTime() + 3 * DAY).toISOString(),
        delivered_at: outcome === "delivered" ? new Date(placedAt.getTime() + 7 * DAY).toISOString() : null,
        events: [
          { at: new Date(placedAt.getTime() + 3 * DAY).toISOString(), status: "Picked up", location: "Origin hub" },
          { at: new Date(placedAt.getTime() + 4 * DAY).toISOString(), status: "In transit", location: "Bhiwandi sort centre" },
          ...(outcome === "delivered" ? [{ at: new Date(placedAt.getTime() + 7 * DAY).toISOString(), status: "Delivered", location: customer.city }] : []),
        ],
      }), "shipment")
      if (outcome === "delivered") {
        await must(db.rpc("update_order_status", { p_order_id: orderId, p_status: "out_for_delivery", p_note: "Out for delivery", p_actor: staffId }), "ofd")
        await must(db.rpc("update_order_status", { p_order_id: orderId, p_status: "delivered", p_note: "Delivered — enjoy your artwork", p_actor: staffId }), "delivered")
        for (const u of unique) deliveredOrders.push({ orderId, userId, artworkId: u.id })
      }
    }

    // Backdate timestamps so reports and charts reflect history
    const iso = (offsetDays: number) => new Date(placedAt.getTime() + offsetDays * DAY).toISOString()
    await must(db.from("orders").update({
      created_at: iso(0), placed_at: iso(0),
      confirmed_at: outcome === "awaiting" ? null : iso(0.01),
      shipped_at: outcome === "shipped" || outcome === "delivered" ? iso(3) : null,
      delivered_at: outcome === "delivered" ? iso(7) : null,
      cancelled_at: outcome === "cancelled" ? iso(1) : null,
      reservation_expires_at: outcome === "awaiting" ? new Date(Date.now() + 25 * 60_000).toISOString() : null,
    }).eq("id", orderId), "backdate")
    const history = await must(db.from("order_status_history").select("id").eq("order_id", orderId).order("created_at"), "history")
    for (const [k, h] of history.entries()) {
      const offs = [0, 0.01, 1.5, 2.5, 3, 6, 7][k] ?? k
      await db.from("order_status_history").update({ created_at: iso(outcome === "cancelled" && k === history.length - 1 ? 1 : offs) }).eq("id", h.id)
    }
    await db.from("payments").update({ created_at: iso(0), captured_at: outcome === "awaiting" ? null : iso(0.01) }).eq("order_id", orderId)
    await db.from("coupon_usage").update({ created_at: iso(0) }).eq("order_id", orderId)
  }
  await db.from("notifications").delete().gte("created_at", new Date(Date.now() - DAY).toISOString()).eq("type", "order_status")

  // ---------------------------------------------------------------- reviews, wishlists, history
  console.log("→ reviews, wishlists, analytics")
  const reviewBodies = [
    "Even more beautiful in person — the colours shift through the day. Packed impeccably.",
    "Arrived well protected with the certificate. It has completely changed our living room.",
    "The texture is wonderful and the size is exactly as described. Very happy.",
    "Beautiful work, quick delivery and the team kept me informed throughout.",
    "Our second purchase here. Lovely quality and presentation.",
  ]
  const reviewed = new Set<string>()
  for (const d of deliveredOrders) {
    const key = `${d.userId}:${d.artworkId}`
    if (reviewed.has(key) || rng() < 0.3) continue
    reviewed.add(key)
    const item = await must(db.from("order_items").select("id").eq("order_id", d.orderId).eq("artwork_id", d.artworkId).single(), "order item")
    await must(db.from("reviews").insert({
      artwork_id: d.artworkId, user_id: d.userId, order_item_id: item.id, rating: pick([5, 5, 5, 4, 4, 3]),
      title: pick(["Stunning", "Better than the photos", "Worth every rupee", "Lovely piece", "Beautifully packed"]),
      body: pick(reviewBodies), is_verified_purchase: true, status: rng() < 0.85 ? "approved" : "pending",
    }), "review")
  }

  for (const [i, uid] of customerIds.entries()) {
    const wl = await must(db.from("wishlists").insert({ user_id: uid, share_token: randomBytes(12).toString("hex"), is_public: i % 3 === 0 }).select("id").single(), "wishlist")
    const picks = [...new Set(Array.from({ length: int(2, 6) }, () => pick(artworks)))]
    await must(db.from("wishlist_items").insert(picks.map((a) => ({ wishlist_id: wl.id, artwork_id: a.id, price_at_add_paise: a.price }))), "wishlist items")
    await must(db.from("recently_viewed").insert([...new Set(Array.from({ length: 6 }, () => pick(artworks).id))].map((artwork_id, k) => ({ user_id: uid, artwork_id, viewed_at: new Date(Date.now() - k * 3600_000).toISOString() }))), "recently viewed")
  }

  // Synthetic funnel events (first-party analytics)
  const events: Database["public"]["Tables"]["analytics_events"]["Insert"][] = []
  for (let s = 0; s < 1400; s++) {
    const at = new Date(Date.now() - between(0, 90) * DAY)
    const sid = randomUUID()
    const art = pick(artworks)
    events.push({ session_id: sid, event: "page_view", path: "/", created_at: at.toISOString() })
    if (rng() < 0.72) events.push({ session_id: sid, event: "product_view", artwork_id: art.id, path: `/artwork/${art.slug}`, created_at: at.toISOString() })
    if (rng() < 0.12) events.push({ session_id: sid, event: "add_to_cart", artwork_id: art.id, created_at: at.toISOString() })
    if (rng() < 0.05) events.push({ session_id: sid, event: "begin_checkout", created_at: at.toISOString() })
  }
  const orders = await must(db.from("orders").select("id, created_at, user_id").in("payment_status", ["paid", "partially_refunded"]), "paid orders")
  for (const o of orders) events.push({ session_id: randomUUID(), user_id: o.user_id, event: "purchase", order_id: o.id, created_at: o.created_at })
  for (let i = 0; i < events.length; i += 500) await must(db.from("analytics_events").insert(events.slice(i, i + 500)), "events")

  // ---------------------------------------------------------------- advisory, inquiries, support
  console.log("→ advisory, inquiries, support")
  for (const [i, r] of ADVISORY_REQUESTS.entries()) {
    const req = await must(db.from("advisory_requests").insert({
      name: r.name, email: r.email, room_type: r.room_type, wall_width_cm: r.wall_width_cm, wall_height_cm: r.wall_height_cm,
      preferred_styles: r.styles, preferred_colors: r.colors, preferred_mediums: r.mediums, interior_style: r.interior,
      budget_min_paise: r.budget[0], budget_max_paise: r.budget[1], requirements: r.requirements,
      status: i === 0 ? "responded" : "new", assigned_to: i === 0 ? advisorId : null,
      response_message: i === 0 ? "Thank you for the photos! Here are three large works that will hold that wall beautifully. Happy to arrange a video call." : null,
      responded_at: i === 0 ? new Date().toISOString() : null,
    }).select("id").single(), "advisory")
    if (i === 0) {
      const recs = artworks.filter((a) => a.edition === "original" && a.price > 5_000_000).slice(0, 3)
      await must(db.from("advisory_recommendations").insert(recs.map((a, k) => ({ request_id: req.id, artwork_id: a.id, sort_order: k, note: "Scale works well for a 3.2 m wall" }))), "recs")
    }
  }

  await must(db.from("inquiries").insert([
    { type: "artwork", artwork_id: artworks[3]!.id, name: "Rahul Verma", email: "rahul.verma@example.com", user_id: customerIds[2], subject: "Framing", message: "Could this be framed in natural oak? And how long would that add to delivery?" },
    { type: "contact", artwork_id: null, user_id: null, name: "Corporate gifting team", email: "gifting@example.com", subject: "Bulk order for office", message: "We are furnishing a new office in Gurugram and would like to discuss 20–30 works." },
  ]), "inquiries")

  const ticket = await must(db.from("support_tickets").insert({ user_id: customerIds[1]!, subject: "Can I change my delivery address?", category: "order" }).select("id").single(), "ticket")
  await must(db.from("support_messages").insert([
    { ticket_id: ticket.id, author_id: customerIds[1]!, is_staff: false, body: "I'm moving next week — could you ship to my new address in Whitefield instead?" },
    { ticket_id: ticket.id, author_id: staffId, is_staff: true, body: "Of course! Please share the full address and we'll update it before dispatch." },
  ]), "messages")
  await db.from("support_tickets").update({ status: "awaiting_customer" }).eq("id", ticket.id)

  await must(db.from("newsletter_subscribers").insert(
    Array.from({ length: 24 }, (_, i) => ({ email: `collector${i + 1}@example.com`, source: pick(["footer", "homepage", "checkout"]), subscribed_at: new Date(Date.now() - int(0, 90) * DAY).toISOString() }))
  ), "subscribers")

  console.log(`\n✓ Seeded ${artworks.length} artworks across ${SERIES.length} series in ${Math.round((Date.now() - t0) / 1000)}s\n`)
  console.log("Demo logins (password for all: " + PASSWORD + ")")
  console.log("  admin      admin@thinkofart.test")
  console.log("  staff      staff@thinkofart.test")
  console.log("  advisor    advisor@thinkofart.test")
  console.log("  customer   aarav.mehta@example.com        (and the other CUSTOMERS in scripts/seed/data.ts)")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
