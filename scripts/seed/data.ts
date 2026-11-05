/**
 * DEMO SEED DATA ONLY — fictional artworks, customers and editorial
 * content for local development and staging. Never load into production.
 */
import type { GeneratorName, PaletteName } from "./art.ts"

export type SeriesSpec = {
  name: string
  /** One sentence used in each work's description. */
  note: string
  generator: GeneratorName
  palettes: PaletteName[]
  works: {
    category: string
    subcategory?: string
    mediums: string[]
    styleTerms: string[]
    subjectTerms: string[]
    material: string
    edition: "original" | "limited_edition" | "open_edition"
    sizeCm: [number, number] // long side range
    aspect: number[] // width / height options
    priceRupees: [number, number]
    framed?: number // probability
    depthCm?: [number, number]
  }[]
  titles: string[]
}

/** Bodies of work in the demo catalogue. Each series drives one image generator and palette set. */
export const SERIES: SeriesSpec[] = [
  {
    name: "Temple Walls",
    note: "Luminous fields of colour built in thin, layered washes, recalling the weathered lime-washed walls of Tamil temple towns.",
    generator: "colorField", palettes: ["ochre", "terracotta", "indigo", "dusk"],
    works: [{ category: "paintings", subcategory: "acrylic-paintings", mediums: ["acrylic"], styleTerms: ["abstract", "contemporary", "minimalist"], subjectTerms: [], material: "Canvas", edition: "original", sizeCm: [75, 150], aspect: [0.75, 0.8], priceRupees: [48000, 185000], framed: 0.2 }],
    titles: ["Stillness in Turmeric", "Monsoon Ledger", "Two Rooms of Light", "Ochre Silence", "The Quiet Between", "Field Notes in Rust"],
  },
  {
    name: "High Country",
    note: "The Kumaon and Garhwal ranges painted from life, where distance, mist and the long blue hour are the true subjects.",
    generator: "horizon", palettes: ["monsoon", "sage", "dusk", "slate"],
    works: [{ category: "paintings", subcategory: "oil-paintings", mediums: ["oil"], styleTerms: ["contemporary", "impressionist"], subjectTerms: ["landscape", "nature"], material: "Linen canvas", edition: "original", sizeCm: [60, 140], aspect: [1.5, 1.33, 2.1], priceRupees: [36000, 160000], framed: 0.5 }],
    titles: ["Kumaon After Rain", "Ridge Lines at Dawn", "The Valley Holds Its Breath", "Deodar Hours", "Blue Hour, Munsiyari", "Mist over Chaukori"],
  },
  {
    name: "Garden Studies",
    note: "Botanical watercolours, precise but never stiff, each sheet keeping the breath of the brush.",
    generator: "botanical", palettes: ["sage", "lotus", "saffron"],
    works: [{ category: "paintings", subcategory: "watercolour-paintings", mediums: ["watercolour"], styleTerms: ["contemporary", "minimalist"], subjectTerms: ["floral", "nature"], material: "300 gsm cotton paper", edition: "original", sizeCm: [40, 75], aspect: [0.75, 0.7], priceRupees: [14000, 42000], framed: 0.6 }],
    titles: ["Monstera Study", "Kadam in Bloom", "Garden at Ballygunge", "Fern Song", "Tea Garden Notes"],
  },
  {
    name: "City Geometry",
    note: "Carved windows, kite-strewn skies and tie-dye grids distilled into hard-edged geometric compositions.",
    generator: "geometric", palettes: ["vermilion", "indigo", "teal", "ochre"],
    works: [
      { category: "paintings", subcategory: "acrylic-paintings", mediums: ["acrylic"], styleTerms: ["geometric", "modern"], subjectTerms: ["architecture"], material: "Canvas", edition: "original", sizeCm: [60, 120], aspect: [1, 0.8], priceRupees: [32000, 120000], framed: 0.3 },
      { category: "prints", subcategory: "serigraphs", mediums: ["serigraph"], styleTerms: ["geometric", "modern"], subjectTerms: [], material: "Archival Fabriano paper", edition: "limited_edition", sizeCm: [40, 60], aspect: [1, 0.8], priceRupees: [6500, 14000], framed: 0.4 },
    ],
    titles: ["Bandhani Grid", "Pol Windows I", "Kite Season", "Stepwell Geometry", "Manek Chowk at Noon", "Uttarayan Blue"],
  },
  {
    name: "Warm Forms",
    note: "Arches and suns drawn from the granite landscape of Hampi, reduced until only warmth and rhythm remain.",
    generator: "arcs", palettes: ["terracotta", "dusk", "sage", "saffron"],
    works: [
      { category: "prints", subcategory: "giclee-prints", mediums: ["giclee"], styleTerms: ["minimalist", "contemporary"], subjectTerms: ["landscape"], material: "Hahnemühle Photo Rag 308 gsm", edition: "limited_edition", sizeCm: [40, 70], aspect: [0.75, 0.7], priceRupees: [3800, 9500], framed: 0.5 },
      { category: "prints", subcategory: "giclee-prints", mediums: ["giclee"], styleTerms: ["minimalist"], subjectTerms: [], material: "Archival matte paper", edition: "open_edition", sizeCm: [30, 50], aspect: [0.75], priceRupees: [2400, 4200], framed: 0.3 },
    ],
    titles: ["Sunrise, Hampi", "Arches of Mysore", "Terracotta Rainbow", "Evening Stack", "Soft Horizon No. 3", "Granite Morning"],
  },
  {
    name: "Tempo",
    note: "Large, fast canvases layered gesture over gesture until the surface hums, with music setting the tempo.",
    generator: "gestural", palettes: ["indigo", "vermilion", "noir"],
    works: [{ category: "paintings", subcategory: "mixed-media-paintings", mediums: ["mixed-media", "acrylic"], styleTerms: ["abstract", "expressionist"], subjectTerms: ["music-dance"], material: "Canvas", edition: "original", sizeCm: [90, 180], aspect: [1.33, 1.25, 1], priceRupees: [65000, 240000], framed: 0 }],
    titles: ["Raga for an Empty Room", "Dhol at Midnight", "Undertow", "Ganesh Peth Traffic", "Conversation in Indigo"],
  },
  {
    name: "Warli Stories",
    note: "Painted in the Warli tradition of the Sahyadri foothills: rice-paste white on an earth-red ground, with circles of dancers, harvests and weddings.",
    generator: "folk", palettes: ["terracotta"],
    works: [{ category: "folk-art", subcategory: "warli", mediums: ["natural-pigments"], styleTerms: ["folk", "tribal", "traditional"], subjectTerms: ["village-life", "music-dance"], material: "Cloth treated with cow-dung and geru", edition: "original", sizeCm: [45, 90], aspect: [1.33, 1.5], priceRupees: [9500, 38000], framed: 0.3 }],
    titles: ["Tarpa Dance", "Harvest Circle", "The Village Wakes", "Wedding Procession", "Under the Banyan"],
  },
  {
    name: "Malabar Light",
    note: "The backwaters and coastline of Kerala at the edges of the day, built in thin glazes that glow from within.",
    generator: "seascape", palettes: ["dusk", "teal", "slate", "monsoon"],
    works: [{ category: "paintings", subcategory: "oil-paintings", mediums: ["oil"], styleTerms: ["impressionist", "contemporary"], subjectTerms: ["seascape", "nature"], material: "Canvas", edition: "original", sizeCm: [60, 120], aspect: [1.5, 1.33], priceRupees: [28000, 98000], framed: 0.4 }],
    titles: ["Fort Kochi, Late Light", "Backwater Evening", "Chinese Nets at Dusk", "The Arabian Sea Remembers", "Varkala Cliffs"],
  },
  {
    name: "Night City",
    note: "Mumbai from its rooftops and train doors at 2 a.m., lit by a thousand windows, somewhere between pop and nocturne.",
    generator: "cityscape", palettes: ["dusk", "indigo", "lotus"],
    works: [
      { category: "paintings", subcategory: "acrylic-paintings", mediums: ["acrylic"], styleTerms: ["contemporary", "pop-art"], subjectTerms: ["cityscape", "architecture"], material: "Canvas", edition: "original", sizeCm: [60, 110], aspect: [1.33, 1.5], priceRupees: [26000, 84000], framed: 0.2 },
      { category: "prints", subcategory: "giclee-prints", mediums: ["giclee"], styleTerms: ["contemporary"], subjectTerms: ["cityscape"], material: "Archival matte paper", edition: "open_edition", sizeCm: [40, 60], aspect: [1.33], priceRupees: [3200, 5600], framed: 0.5 },
    ],
    titles: ["Marine Drive, 2 a.m.", "Bandra Rooftops", "Monsoon Local", "Worli Lights", "Dadar Window Glow"],
  },
  {
    name: "Mandalas",
    note: "Mandalas and yantras in stone-ground mineral pigment and touches of gold leaf, following the methods of Jaipur's miniature ateliers.",
    generator: "mandala", palettes: ["saffron", "vermilion", "lotus", "ochre"],
    works: [{ category: "traditional-art", mediums: ["gouache", "natural-pigments"], styleTerms: ["traditional"], subjectTerms: ["spiritual", "mythology"], material: "Wasli paper", edition: "original", sizeCm: [40, 80], aspect: [1], priceRupees: [18000, 72000], framed: 0.7 }],
    titles: ["Surya Mandala", "Lotus of the Inner Court", "Shri Yantra in Saffron", "Temple Bloom", "Meditation in Gold"],
  },
  {
    name: "Ink Hills",
    note: "Sumi ink on handmade paper: mountains of the Western Ghats from a few loaded strokes and a great deal of white space.",
    generator: "inkWash", palettes: ["noir"],
    works: [{ category: "drawings", subcategory: "ink-drawings", mediums: ["ink"], styleTerms: ["minimalist", "contemporary"], subjectTerms: ["landscape", "nature"], material: "Handmade cotton rag paper", edition: "original", sizeCm: [40, 80], aspect: [1.33, 1.5], priceRupees: [12000, 36000], framed: 0.5 }],
    titles: ["Western Ghats in Ink", "Monsoon Study No. 4", "Ponmudi Fog", "Hills, Vermilion Sun"],
  },
  {
    name: "Portraits of the Deccan",
    note: "Faceted, modernist portraits that split each face into planes of light and memory.",
    generator: "cubistFace", palettes: ["lotus", "vermilion", "ochre", "teal"],
    works: [{ category: "paintings", subcategory: "oil-paintings", mediums: ["oil"], styleTerms: ["modern", "contemporary"], subjectTerms: ["portrait", "figurative"], material: "Canvas", edition: "original", sizeCm: [60, 120], aspect: [0.75, 0.8], priceRupees: [42000, 140000], framed: 0.3 }],
    titles: ["Woman with a Bindi", "Charminar Afternoon", "Portrait of Noor", "The Listener", "Ammi in Rose"],
  },
  {
    name: "Quiet Coast",
    note: "Long-exposure photographs of the Goan coast before dawn and in the deep monsoon, the sea smoothed into silk.",
    generator: "photoMinimal", palettes: ["slate", "monsoon", "dusk", "teal"],
    works: [{ category: "photography", subcategory: "fine-art-photography", mediums: ["photographic-print"], styleTerms: ["minimalist", "contemporary"], subjectTerms: ["seascape", "nature"], material: "Hahnemühle Photo Rag Baryta", edition: "limited_edition", sizeCm: [50, 100], aspect: [1.5], priceRupees: [9500, 28000], framed: 0.5 }],
    titles: ["Low Tide, Morjim", "A Post in the Sea", "Fog over Chapora", "Grey Monsoon, Calangute", "Stillwater"],
  },
  {
    name: "River Code",
    note: "Generative works drawn by code from the rivers and handloom textiles of Odisha, then curated, coloured and signed as small editions.",
    generator: "flowField", palettes: ["teal", "saffron", "indigo", "lotus"],
    works: [{ category: "digital-art", subcategory: "generative-art", mediums: ["digital", "giclee"], styleTerms: ["abstract", "contemporary"], subjectTerms: [], material: "Archival pigment print", edition: "limited_edition", sizeCm: [40, 80], aspect: [1], priceRupees: [4500, 12000], framed: 0.3 }],
    titles: ["Current No. 7", "Mahanadi Flow", "Algorithmic Monsoon", "Silk Route Field"],
  },
  {
    name: "Balance",
    note: "Sculptures about balance: cairns, stacked pebbles and weighted curves cast in bronze, made to be lived with and touched.",
    generator: "sculpture", palettes: ["noir", "slate"],
    works: [{ category: "sculptures", subcategory: "bronze-sculptures", mediums: ["bronze"], styleTerms: ["contemporary", "minimalist"], subjectTerms: ["nature"], material: "Cast bronze, patina", edition: "limited_edition", sizeCm: [30, 70], aspect: [0.5, 0.6], priceRupees: [38000, 160000], framed: 0, depthCm: [15, 30] }],
    titles: ["Balance I", "Cairn for a Quiet Morning", "Stacked River Stones", "Equilibrium in Bronze"],
  },
]

export const PALETTE_COLORS: Record<PaletteName, string[]> = {
  ochre: ["orange", "brown", "yellow"],
  indigo: ["blue", "neutral"],
  monsoon: ["green", "grey", "teal"],
  vermilion: ["red", "orange"],
  dusk: ["pink", "purple", "orange"],
  sage: ["green", "neutral"],
  terracotta: ["brown", "orange", "red"],
  noir: ["black", "grey", "white"],
  lotus: ["pink", "red"],
  teal: ["teal", "blue"],
  saffron: ["yellow", "orange", "gold"],
  slate: ["grey", "blue"],
}

export const CUSTOMERS = [
  { name: "Aarav Mehta", email: "aarav.mehta@example.com", city: "Mumbai", state: "Maharashtra", pin: "400050", line1: "14 Carter Road, Bandra West" },
  { name: "Diya Krishnan", email: "diya.k@example.com", city: "Bengaluru", state: "Karnataka", pin: "560038", line1: "221 12th Main, Indiranagar" },
  { name: "Rahul Verma", email: "rahul.verma@example.com", city: "New Delhi", state: "Delhi", pin: "110003", line1: "C-42 Defence Colony" },
  { name: "Sneha Kulkarni", email: "sneha.kulkarni@example.com", city: "Pune", state: "Maharashtra", pin: "411001", line1: "7 Koregaon Park Lane 5" },
  { name: "Imran Siddiqui", email: "imran.s@example.com", city: "Hyderabad", state: "Telangana", pin: "500034", line1: "Road No. 10, Banjara Hills" },
  { name: "Ananya Ghosh", email: "ananya.ghosh@example.com", city: "Kolkata", state: "West Bengal", pin: "700019", line1: "33 Ballygunge Place" },
  { name: "Vivek Nair", email: "vivek.nair@example.com", city: "Kochi", state: "Kerala", pin: "682001", line1: "Princess Street, Fort Kochi" },
  { name: "Priya Shah", email: "priya.shah@example.com", city: "Ahmedabad", state: "Gujarat", pin: "380009", line1: "B-5 Navrangpura Society" },
  { name: "Karan Bedi", email: "karan.bedi@example.com", city: "Chandigarh", state: "Chandigarh", pin: "160009", line1: "House 1120, Sector 9" },
  { name: "Meghna Rao", email: "meghna.rao@example.com", city: "Chennai", state: "Tamil Nadu", pin: "600018", line1: "18 TTK Road, Alwarpet" },
]

export const COLLECTIONS = [
  { slug: "art-for-modern-homes", title: "Art for Modern Homes", subtitle: "Clean lines and confident colour for contemporary interiors", rules: { term_slug: "modern" }, featured: true, pickFrom: ["City Geometry", "Warm Forms", "Temple Walls"] },
  { slug: "luxury-living-room-art", title: "Luxury Living Room Art", subtitle: "Statement originals to anchor a room", rules: { min_price_paise: 9000000 }, featured: true, pickFrom: ["Tempo", "Temple Walls", "High Country"] },
  { slug: "minimalist-paintings", title: "Minimalist Paintings", subtitle: "Restraint, space and quiet confidence", rules: { term_slug: "minimalist" }, featured: false, pickFrom: [] },
  { slug: "indian-traditional-art", title: "Indian Traditional Art", subtitle: "Living traditions, from Warli to Jaipur ateliers", rules: { term_slug: "traditional" }, featured: true, pickFrom: ["Warli Stories", "Mandalas"] },
  { slug: "nature-inspired-art", title: "Nature Inspired Art", subtitle: "Mountains, monsoons, gardens and the sea", rules: { term_slug: "nature" }, featured: false, pickFrom: [] },
  { slug: "abstract-masterpieces", title: "Abstract Masterpieces", subtitle: "Gesture, field and form", rules: { term_slug: "abstract" }, featured: true, pickFrom: [] },
  { slug: "art-under-5000", title: "Art Under ₹5,000", subtitle: "Signed prints and small works to start a collection", rules: { max_price_paise: 500000 }, featured: false, pickFrom: [] },
  { slug: "premium-art-collection", title: "Premium Art Collection", subtitle: "Our most significant original works", rules: { min_price_paise: 12000000 }, featured: false, pickFrom: [] },
  { slug: "best-investments-for-collectors", title: "Best Investments for Art Collectors", subtitle: "Major originals chosen for lasting value", rules: {}, featured: false, pickFrom: ["Tempo", "Temple Walls", "Portraits of the Deccan", "Mandalas", "High Country"] },
]

export const TESTIMONIALS = [
  { author_name: "Priya & Rahul", author_location: "Bengaluru", rating: 5, quote: "We bought our first original painting here. The advisory team sent photos of three options on our actual wall before we decided — it arrived crated, insured and exactly as described." },
  { author_name: "Imran S.", author_location: "Hyderabad", rating: 5, quote: "The certificate of authenticity, the packaging, the hand-written note in the box — it felt like buying from a gallery, without the intimidation." },
  { author_name: "Meghna R.", author_location: "Chennai", rating: 5, quote: "I love that I can see the dimensions next to a sofa. The limited edition print looks far more expensive than it was." },
  { author_name: "Vivek N.", author_location: "Kochi", rating: 4, quote: "Delivery took a little longer than expected, but the team kept me updated at every step and the seascape is stunning." },
  { author_name: "Karan B.", author_location: "Chandigarh", rating: 5, quote: "The wishlist told me the moment a print I had saved dropped in price. I've now bought twice and both arrived beautifully packed." },
]

export const BLOG_POSTS = [
  {
    slug: "how-to-choose-the-right-size-artwork",
    title: "How to choose the right size artwork for your wall",
    excerpt: "A few simple measurements will save you from the most common mistake collectors make: buying art that is too small.",
    tags: ["Guides", "Interiors"],
    author: "The Think Of Art curatorial team",
    body: `Most rooms are under-scaled. A painting that looked generous on screen can feel lost above a three-seater sofa. Before you fall in love with a work, take two minutes to measure.

## Start with the furniture, not the wall

If the art will hang above a sofa, console or bed, aim for a width of **two-thirds to three-quarters** of the furniture below it. Above a 210 cm sofa, that means a work — or a group of works — around 140–160 cm wide.

## Mind the gap

Hang the bottom edge **20–25 cm above the back of the sofa**, and the centre of the work at roughly eye level (around 150 cm from the floor) on a bare wall.

## Use painter's tape

Mark the outline of the artwork on the wall with tape and live with it for a day. Every artwork page on Think Of Art includes a *view in a room* image drawn at true scale next to a two-metre sofa to help.

## When in doubt, go bigger

A single large work almost always feels more considered than a small one. If budget is the constraint, consider a large limited-edition print or a diptych of two smaller originals.

Still unsure? Our [art advisors](/advisory) will happily mock up options on a photo of your wall — free of charge.`,
  },
  {
    slug: "original-limited-edition-or-print",
    title: "Original, limited edition or print? A collector's guide",
    excerpt: "What you are actually buying in each case, how editions are numbered, and why it matters for value.",
    tags: ["Guides", "Collecting"],
    author: "The Think Of Art curatorial team",
    body: `Every listing on Think Of Art is labelled as an **original**, a **limited edition** or a **print**. Here is what each means.

## Originals

A unique, one-of-a-kind work made by hand — a painting, drawing or sculpture. There is only one, and once it is sold it is gone. Originals carry the most long-term value and ship with a certificate of authenticity.

## Limited editions

A fixed number of impressions — for example 25 — produced by printmaking (serigraphy, lithography, etching) or archival pigment printing, then numbered and signed. You will see the edition size and, where applicable, your edition number on the artwork page. Smaller editions are scarcer.

## Open-edition prints

Archival reproductions without a fixed run. They are an accessible way to live with a work you love, printed on museum-grade paper with pigment inks that last for decades.

## Which should you buy?

Buy what moves you, at the scale your room needs. Many collectors start with an edition of a series they love, then graduate to an original.`,
  },
  {
    slug: "caring-for-your-artwork",
    title: "Caring for your artwork: light, humidity and framing",
    excerpt: "Simple habits that keep paintings and works on paper looking as they did on the day they arrived.",
    tags: ["Care"],
    author: "The Think Of Art curatorial team",
    body: `Art is durable, but it appreciates a little care — especially through an Indian monsoon.

## Light

Avoid direct sunlight. UV fades pigments and yellows paper. If a wall gets strong afternoon sun, choose an oil or acrylic on canvas rather than a watercolour, or frame works on paper behind UV-filtering glass.

## Humidity

Keep art away from bathrooms, kitchens and air-conditioner vents. In coastal cities, a dehumidifier during the monsoon is the single best investment for a collection.

## Framing

Works on paper should be framed with acid-free mounts so the paper never touches the glass. Canvases can be hung unframed or floated in a simple tray frame.

## Cleaning

Dust gently with a soft, dry brush. Never use water or cleaning sprays on a painting surface.`,
  },
  {
    slug: "warli-painting-today",
    title: "Warli painting today",
    excerpt: "How a centuries-old tradition from the Sahyadri foothills continues to evolve today.",
    tags: ["Traditions", "Folk art"],
    author: "The Think Of Art editorial team",
    body: `Warli painting began on the mud walls of homes in the hills north of Mumbai, painted for weddings and harvests in white rice paste on an earth-red ground.

## A vocabulary of circles, triangles and lines

The forms are elemental: a circle for the sun and moon, a triangle for mountains and trees, a square for the sacred enclosure. Human figures are two triangles joined at the tip — always in motion.

## The tarpa dance

The most beloved motif is the *tarpa* dance, a spiral of dancers around a musician. It celebrates the cycle of life and the community that sustains it.

## Tradition and the market

Today, Warli is painted on cloth and paper as well as walls, and it hangs in homes and museums worldwide. Our Warli works are painted with natural pigments in the traditional way, and each one ships with a certificate of authenticity.`,
  },
]

export const ADVISORY_REQUESTS = [
  { name: "Rohit Sharma", email: "rohit.sharma@example.com", room_type: "Living room", wall_width_cm: 320, wall_height_cm: 280, styles: ["Abstract", "Contemporary"], colors: ["blue", "neutral"], mediums: ["Acrylic", "Oil"], interior: "Modern", budget: [5000000, 15000000], requirements: "Large statement piece above a grey sofa, room gets afternoon light." },
  { name: "Nandini Iyer", email: "nandini.iyer@example.com", room_type: "Bedroom", wall_width_cm: 240, wall_height_cm: 270, styles: ["Minimalist"], colors: ["pink", "neutral"], mediums: ["Watercolour", "Print"], interior: "Scandinavian", budget: [1000000, 4000000], requirements: "Calm, soft palette, maybe a pair of works." },
]
