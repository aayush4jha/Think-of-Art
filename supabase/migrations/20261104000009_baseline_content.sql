-- =============================================================================
-- Baseline content required in every environment (not demo data):
-- settings defaults, taxonomy, category tree, homepage layout, policy pages
-- and FAQs. All of it is editable from the admin panel.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
insert into public.platform_settings (key, value, is_public) values
('general', '{
  "site_name": "Think Of Art",
  "tagline": "Original art, made to be lived with",
  "logo_url": null,
  "support_email": "care@thinkofart.in",
  "support_phone": "+91 00000 00000",
  "whatsapp_number": "",
  "address": "",
  "legal_name": "",
  "gstin": ""
}', true),
('social', '{
  "instagram": "", "facebook": "", "pinterest": "", "youtube": "", "x": "", "linkedin": ""
}', true),
('seo', '{
  "default_title": "Think Of Art — Buy Original Paintings & Art Online in India",
  "title_template": "%s | Think Of Art",
  "default_description": "Discover and collect original paintings and limited-edition prints. Every original ships with a certificate of authenticity and insured delivery across India.",
  "og_image_url": null
}', true),
('commerce', '{
  "currency": "INR",
  "guest_checkout_enabled": true,
  "cod_enabled": true,
  "cod_fee_paise": 5000,
  "cod_max_order_paise": 5000000,
  "reservation_minutes": 30,
  "return_window_days": 7,
  "razorpay_enabled": true
}', true),
('shipping', '{
  "free_shipping_threshold_paise": 500000,
  "standard_fee_paise": 49900,
  "express_enabled": true,
  "express_fee_paise": 129900,
  "standard_days_min": 5,
  "standard_days_max": 9,
  "express_days_min": 2,
  "express_days_max": 4
}', true),
('tax', '{
  "enabled": true,
  "label": "GST",
  "prices_include_tax": true,
  "default_rate_percent": 5,
  "seller_state": "Maharashtra",
  "tax_shipping": false
}', true),
('email', '{
  "from_name": "Think Of Art",
  "reply_to": "care@thinkofart.in",
  "admin_notification_emails": []
}', false),
('notifications', '{
  "admin_new_order": true,
  "admin_low_stock": true,
  "admin_new_advisory": true
}', false),
('reviews', '{
  "auto_approve": false,
  "edit_window_days": 30,
  "allow_delete": true,
  "require_purchase": true
}', true);

-- ---------------------------------------------------------------------------
-- Taxonomy
-- ---------------------------------------------------------------------------
insert into public.taxonomy_terms (kind, slug, name, sort_order) values
  ('style', 'abstract', 'Abstract', 1),
  ('style', 'modern', 'Modern', 2),
  ('style', 'contemporary', 'Contemporary', 3),
  ('style', 'traditional', 'Traditional', 4),
  ('style', 'folk', 'Folk', 5),
  ('style', 'minimalist', 'Minimalist', 6),
  ('style', 'expressionist', 'Expressionist', 7),
  ('style', 'impressionist', 'Impressionist', 8),
  ('style', 'realism', 'Realism', 9),
  ('style', 'geometric', 'Geometric', 10),
  ('style', 'pop-art', 'Pop Art', 11),
  ('style', 'surrealism', 'Surrealism', 12),
  ('style', 'tribal', 'Tribal', 13),
  ('style', 'miniature', 'Miniature', 14),

  ('subject', 'landscape', 'Landscape', 1),
  ('subject', 'portrait', 'Portrait', 2),
  ('subject', 'figurative', 'Figurative', 3),
  ('subject', 'spiritual', 'Religious & Spiritual', 4),
  ('subject', 'nature', 'Nature', 5),
  ('subject', 'floral', 'Floral & Botanical', 6),
  ('subject', 'seascape', 'Seascape', 7),
  ('subject', 'cityscape', 'Cityscape', 8),
  ('subject', 'animals', 'Animals & Birds', 9),
  ('subject', 'still-life', 'Still Life', 10),
  ('subject', 'village-life', 'Village Life', 11),
  ('subject', 'mythology', 'Mythology', 12),
  ('subject', 'music-dance', 'Music & Dance', 13),
  ('subject', 'love', 'Love & Couples', 14),
  ('subject', 'architecture', 'Architecture', 15),

  ('medium', 'oil', 'Oil', 1),
  ('medium', 'acrylic', 'Acrylic', 2),
  ('medium', 'watercolour', 'Watercolour', 3),
  ('medium', 'gouache', 'Gouache', 4),
  ('medium', 'mixed-media', 'Mixed Media', 5),
  ('medium', 'ink', 'Ink', 6),
  ('medium', 'charcoal', 'Charcoal', 7),
  ('medium', 'graphite', 'Pencil & Graphite', 8),
  ('medium', 'pastel', 'Pastel', 9),
  ('medium', 'tempera', 'Tempera', 10),
  ('medium', 'natural-pigments', 'Natural Pigments', 11),
  ('medium', 'serigraph', 'Serigraph', 12),
  ('medium', 'giclee', 'Archival Giclée', 13),
  ('medium', 'lithograph', 'Lithograph', 14),
  ('medium', 'etching', 'Etching', 15),
  ('medium', 'photographic-print', 'Photographic Print', 16),
  ('medium', 'digital', 'Digital', 17),
  ('medium', 'bronze', 'Bronze', 18),
  ('medium', 'wood', 'Wood', 19),
  ('medium', 'ceramic', 'Ceramic', 20),
  ('medium', 'stone', 'Stone', 21),
  ('medium', 'brass', 'Brass', 22);

insert into public.taxonomy_terms (kind, slug, name, hex_color, sort_order) values
  ('color', 'red', 'Red', '#B3261E', 1),
  ('color', 'orange', 'Orange', '#D9692C', 2),
  ('color', 'yellow', 'Yellow', '#E3B23C', 3),
  ('color', 'green', 'Green', '#4C7A4A', 4),
  ('color', 'teal', 'Teal', '#2E7A78', 5),
  ('color', 'blue', 'Blue', '#2C4F8C', 6),
  ('color', 'purple', 'Purple', '#6A4A8C', 7),
  ('color', 'pink', 'Pink', '#D98BA0', 8),
  ('color', 'brown', 'Brown', '#7A5236', 9),
  ('color', 'gold', 'Gold', '#B8913A', 10),
  ('color', 'neutral', 'Neutral', '#CFC6B8', 11),
  ('color', 'grey', 'Grey', '#8A8A86', 12),
  ('color', 'black', 'Black', '#1C1B19', 13),
  ('color', 'white', 'White', '#F4F1EA', 14);

-- ---------------------------------------------------------------------------
-- Categories: primary (artworks are assigned to these) and term-backed
-- ---------------------------------------------------------------------------
insert into public.categories (slug, name, description, sort_order, term_id, gst_rate_percent) values
  ('paintings', 'Paintings', 'Original paintings in oil, acrylic, watercolour and mixed media, each one of a kind.', 1, null, null),
  ('abstract-art', 'Abstract Art', 'Colour, gesture and form freed from the literal — abstraction across every medium.', 2,
     (select id from public.taxonomy_terms where kind = 'style' and slug = 'abstract'), null),
  ('modern-art', 'Modern Art', 'Works rooted in the modernist movements that reshaped twentieth-century art.', 3,
     (select id from public.taxonomy_terms where kind = 'style' and slug = 'modern'), null),
  ('contemporary-art', 'Contemporary Art', 'New work responding to the world as it is now.', 4,
     (select id from public.taxonomy_terms where kind = 'style' and slug = 'contemporary'), null),
  ('traditional-art', 'Traditional Art', 'Tanjore, Mysore, miniature and other classical Indian painting traditions.', 5, null, null),
  ('folk-art', 'Folk Art', 'Madhubani, Gond, Warli, Pattachitra and living folk traditions from across India.', 6, null, null),
  ('religious-art', 'Religious Art', 'Devotional and spiritual works — deities, mythology and sacred geometry.', 7,
     (select id from public.taxonomy_terms where kind = 'subject' and slug = 'spiritual'), null),
  ('landscape-paintings', 'Landscape Paintings', 'Mountains, monsoons, coastlines and cities, painted from life.', 8,
     (select id from public.taxonomy_terms where kind = 'subject' and slug = 'landscape'), null),
  ('portraits', 'Portraits', 'Faces and characters rendered with intimacy.', 9,
     (select id from public.taxonomy_terms where kind = 'subject' and slug = 'portrait'), null),
  ('figurative-art', 'Figurative Art', 'The human figure in motion, repose and story.', 10,
     (select id from public.taxonomy_terms where kind = 'subject' and slug = 'figurative'), null),
  ('photography', 'Photography', 'Limited-edition fine art photography on archival paper.', 11, null, null),
  ('digital-art', 'Digital Art', 'Digital paintings and generative work, produced as signed archival prints.', 12, null, null),
  ('drawings', 'Drawings', 'Charcoal, ink, graphite and pastel works on paper.', 13, null, null),
  ('prints', 'Prints', 'Serigraphs, lithographs, etchings and archival giclée editions.', 14, null, null),
  ('sculptures', 'Sculptures', 'Bronze, wood, stone and ceramic sculpture for the home and garden.', 15, null, null);

insert into public.subcategories (category_id, slug, name, sort_order)
select c.id, s.slug, s.name, s.sort_order
  from (values
    ('paintings', 'oil-paintings', 'Oil Paintings', 1),
    ('paintings', 'acrylic-paintings', 'Acrylic Paintings', 2),
    ('paintings', 'watercolour-paintings', 'Watercolour Paintings', 3),
    ('paintings', 'mixed-media-paintings', 'Mixed Media', 4),
    ('traditional-art', 'tanjore', 'Tanjore', 1),
    ('traditional-art', 'mysore', 'Mysore', 2),
    ('traditional-art', 'miniature', 'Miniature', 3),
    ('traditional-art', 'pichwai', 'Pichwai', 4),
    ('folk-art', 'madhubani', 'Madhubani', 1),
    ('folk-art', 'gond', 'Gond', 2),
    ('folk-art', 'warli', 'Warli', 3),
    ('folk-art', 'pattachitra', 'Pattachitra', 4),
    ('folk-art', 'kalighat', 'Kalighat', 5),
    ('photography', 'fine-art-photography', 'Fine Art', 1),
    ('photography', 'black-and-white', 'Black & White', 2),
    ('photography', 'street-photography', 'Street', 3),
    ('digital-art', 'digital-painting', 'Digital Painting', 1),
    ('digital-art', 'generative-art', 'Generative', 2),
    ('drawings', 'charcoal-drawings', 'Charcoal', 1),
    ('drawings', 'ink-drawings', 'Ink', 2),
    ('drawings', 'pencil-drawings', 'Pencil & Graphite', 3),
    ('prints', 'serigraphs', 'Serigraphs', 1),
    ('prints', 'giclee-prints', 'Giclée Prints', 2),
    ('prints', 'lithographs', 'Lithographs', 3),
    ('prints', 'etchings-woodcuts', 'Etchings & Woodcuts', 4),
    ('sculptures', 'bronze-sculptures', 'Bronze', 1),
    ('sculptures', 'wood-sculptures', 'Wood', 2),
    ('sculptures', 'ceramic-sculptures', 'Ceramic', 3),
    ('sculptures', 'stone-sculptures', 'Stone', 4)
  ) as s (category_slug, slug, name, sort_order)
  join public.categories c on c.slug = s.category_slug;

-- ---------------------------------------------------------------------------
-- Homepage layout (order, visibility and options editable in admin)
-- ---------------------------------------------------------------------------
insert into public.homepage_sections (key, type, title, subtitle, config, sort_order) values
  ('hero', 'hero', null, null, '{}', 10),
  ('categories', 'category_tiles', 'Explore by category', 'Find your way in', '{"limit": 8}', 20),
  ('trending', 'artwork_rail', 'Trending now', 'What collectors are looking at this week', '{"source": "trending", "limit": 8}', 30),
  ('collections', 'collections', 'Curated collections', 'Edited by our curators, refreshed every season', '{"featured_only": true, "limit": 4}', 40),
  ('styles', 'term_tiles', 'Shop by style', null, '{"kind": "style", "limit": 8}', 50),
  ('new', 'artwork_rail', 'New arrivals', 'Fresh from the studio', '{"source": "new", "limit": 8}', 70),
  ('editions', 'editions_split', 'Originals & prints', 'One of a kind, or a signed edition', '{}', 80),
  ('subjects', 'term_tiles', 'Shop by subject', null, '{"kind": "subject", "limit": 10}', 90),
  ('price', 'price_bands', 'Shop by price', 'Exceptional art at every budget', '{"bands": [[0, 1000000], [1000000, 2500000], [2500000, 5000000], [5000000, 10000000], [10000000, null]]}', 100),
  ('bestsellers', 'artwork_rail', 'Bestselling paintings', null, '{"source": "bestselling", "category_slug": "paintings", "limit": 8}', 110),
  ('recommended', 'recommended', 'Recommended for you', 'Based on what you have been exploring', '{"limit": 8}', 120),
  ('advisory', 'advisory_cta', 'Not sure where to start?', 'Our art advisors will shortlist works for your space and budget — free of charge.', '{}', 130),
  ('testimonials', 'testimonials', 'From our collectors', null, '{"limit": 6}', 140),
  ('journal', 'blog_posts', 'From the journal', 'Stories, studio visits and guides for collectors', '{"limit": 3}', 150),
  ('newsletter', 'newsletter', 'Be first to see new work', 'A short letter, twice a month: new arrivals, studio stories and private previews.', '{}', 160);

-- ---------------------------------------------------------------------------
-- Policy pages (starting drafts — review with your legal advisor)
-- ---------------------------------------------------------------------------
insert into public.static_pages (slug, title, summary, body_markdown) values
('about', 'About Think Of Art', 'Original art, offered directly from the studio.',
$md$Think Of Art is a home for original art, offered directly from our studio to the people who want to live with it.

## What we believe

**Art should be lived with.** Every work here is made to reward looking at every day — not to fit a trend.

**Buying art should feel safe.** Each original ships with a certificate of authenticity, professional packaging and transit insurance.

## Every piece, handled with care

Each work is photographed, measured and documented before it is listed, so that what arrives at your door is exactly what you chose.

## Talk to us

Questions about a work, a commission or your space? We're a message away — [contact us](/contact) or [request free art advisory](/advisory).$md$),

('shipping-policy', 'Shipping Policy', 'How we pack, insure and deliver your artwork.',
$md$## Where we ship

We currently deliver to all serviceable PIN codes in India. International shipping is available on request — [contact us](/contact) for a quote.

## Dispatch times

Each artwork page shows an estimated dispatch time. Originals typically leave our studio within 3–7 working days; framed works and editions printed to order may take longer.

## Delivery options

- **Standard delivery** — usually 5–9 working days after dispatch.
- **Express delivery** — usually 2–4 working days after dispatch, where available.

Shipping charges are calculated at checkout. Orders above the free-shipping threshold shown in your cart ship free with standard delivery.

## Packaging and insurance

Canvas works are shipped stretched or rolled in a rigid tube as described on the artwork page. Framed works and sculptures are crated or double-boxed with corner protection. Every shipment is insured against transit damage until it is delivered.

## Tracking

Once your order ships you will receive a tracking number by email, and you can follow progress from **My account → Orders** or the [order tracking page](/track-order).

## Damaged on arrival

Please record an unboxing video and inspect your artwork on delivery. If anything is damaged, write to us within 48 hours with photos and we will arrange a replacement, repair or full refund.$md$),

('returns-policy', 'Return & Refund Policy', 'Our promise if a work is not right for you.',
$md$## 7-day returns

If an artwork is not right for your space, you may request a return within **7 days of delivery**. The work must be returned unused, in its original packaging, with its certificate of authenticity.

## Not eligible for return

- Commissioned or personalised works
- Works marked "final sale" on the artwork page
- Works damaged after delivery

## How to request a return

Open **My account → Orders**, choose the order and raise a support request, or write to us. We will arrange a pickup from your address.

## Refunds

Once the returned work reaches us and passes inspection, we issue a refund to the original payment method. Refunds typically reflect within 5–7 working days, depending on your bank. Cash-on-delivery orders are refunded by bank transfer.

Original shipping charges are non-refundable unless the work arrived damaged or not as described.$md$),

('privacy-policy', 'Privacy Policy', 'What we collect, why, and the choices you have.',
$md$This policy explains how Think Of Art collects and uses personal information when you browse or buy on our website.

## Information we collect

- **Account information** — name, email address, phone number and password (stored securely by our authentication provider).
- **Order information** — shipping and billing addresses, items purchased and order history.
- **Payment information** — payments are processed by our payment partner. We never see or store your full card number, UPI PIN or banking passwords.
- **Usage information** — pages viewed and searches made, used to improve recommendations and the site.

## How we use it

To process and deliver orders, provide customer support, prevent fraud, send transactional messages, and — only if you opt in — send our newsletter.

## Sharing

We share the minimum necessary information with service providers who help us operate: payment processing, shipping and delivery, and email delivery. We do not sell personal information.

## Your choices

You can update your profile, manage saved addresses, unsubscribe from marketing emails and request deletion of your account at any time from **My account → Settings** or by contacting us.

## Security

Data is encrypted in transit and access to customer information is restricted to our team.

## Contact

For privacy questions, write to the support email listed on our [contact page](/contact).$md$),

('terms-and-conditions', 'Terms & Conditions', 'The terms that apply when you use Think Of Art.',
$md$By using Think Of Art you agree to these terms.

## The store

Think Of Art sells original artworks directly from our studio. We process payments and coordinate delivery.

## Accounts

You are responsible for keeping your login details secure and for activity under your account. We may suspend accounts that misuse the platform.

## Prices and payment

Prices are shown in Indian Rupees and include applicable GST unless stated otherwise. The final amount, including shipping, is confirmed at checkout. An order is confirmed only once payment has been verified (or, for cash on delivery, once we confirm the order).

## Availability

Original artworks are unique. If a work becomes unavailable after you order — for example, because of a simultaneous purchase — we will cancel the order and refund you in full.

## Intellectual property

Copyright in each artwork remains with its creator. Buying an artwork transfers ownership of the physical object, not the right to reproduce it.

## Liability

To the extent permitted by law, our liability for any order is limited to the amount you paid for it.

## Governing law

These terms are governed by the laws of India.$md$);

-- ---------------------------------------------------------------------------
-- FAQs
-- ---------------------------------------------------------------------------
insert into public.faqs (category, question, answer_markdown, sort_order) values
('Buying', 'Are the artworks original?', 'Every listing is clearly marked as an **original**, a **limited edition** (numbered and signed) or an **open edition print**. Originals and limited editions ship with a certificate of authenticity.', 1),
('Buying', 'Can I see more photos or ask a question about a work?', 'Yes. Use **Ask about this artwork** on any artwork page and our team will reply, usually within one working day. We can share additional photos or a video.', 2),
('Buying', 'Do prices include GST?', 'Yes, displayed prices include GST unless stated otherwise. The tax amount is shown separately in your cart and on your invoice.', 3),
('Payments', 'Which payment methods do you accept?', 'UPI, credit and debit cards, net banking and popular wallets through our secure payment partner. Cash on delivery is available on eligible orders.', 1),
('Payments', 'Is my payment secure?', 'Payments are processed by a PCI-DSS compliant payment gateway. We never see or store your card details.', 2),
('Shipping', 'How is art packed?', 'Canvases are shipped stretched or rolled in rigid tubes; framed works and sculptures are crated or double-boxed. Every shipment is insured until delivery.', 1),
('Shipping', 'How long does delivery take?', 'Most orders are delivered within 7–14 days of purchase, including preparation time. You will see an estimated date at checkout.', 2),
('Returns', 'Can I return an artwork?', 'Yes — eligible works can be returned within 7 days of delivery. See our [return policy](/returns-policy) for details.', 1),
('Buying', 'Can I commission a piece?', 'Often, yes. Use **Ask about this artwork** or [contact us](/contact) with the size, palette and timeline you have in mind and we''ll let you know what is possible.', 4);
