-- =============================================================================
-- Engagement (reviews, history, advisory, support, notifications)
-- and content management (blog, homepage, testimonials, FAQ, static pages)
-- =============================================================================

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  title text check (title is null or length(title) <= 120),
  body text not null check (length(body) between 10 and 4000),
  image_urls text[] not null default '{}',
  is_verified_purchase boolean not null default false,
  status public.review_status not null default 'pending',
  moderation_note text,
  moderated_by uuid references auth.users (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artwork_id, user_id)
);
create index reviews_artwork_idx on public.reviews (artwork_id, status, created_at desc);
create index reviews_status_idx on public.reviews (status, created_at desc);
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.recently_viewed (
  user_id uuid not null references auth.users (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);
create index recently_viewed_user_idx on public.recently_viewed (user_id, viewed_at desc);

-- ---------------------------------------------------------------------------
-- Art advisory
-- ---------------------------------------------------------------------------
create table public.advisory_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  email extensions.citext not null,
  phone text,
  room_type text not null,
  wall_width_cm numeric(7, 2) check (wall_width_cm is null or wall_width_cm > 0),
  wall_height_cm numeric(7, 2) check (wall_height_cm is null or wall_height_cm > 0),
  preferred_styles text[] not null default '{}',
  preferred_colors text[] not null default '{}',
  preferred_mediums text[] not null default '{}',
  interior_style text,
  budget_min_paise bigint check (budget_min_paise is null or budget_min_paise >= 0),
  budget_max_paise bigint check (budget_max_paise is null or budget_max_paise >= 0),
  reference_image_paths text[] not null default '{}',  -- private 'advisory' bucket
  requirements text,
  status public.advisory_status not null default 'new',
  assigned_to uuid references auth.users (id) on delete set null,
  response_message text,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index advisory_requests_status_idx on public.advisory_requests (status, created_at desc);
create index advisory_requests_user_idx on public.advisory_requests (user_id);
create trigger advisory_requests_updated_at before update on public.advisory_requests
  for each row execute function public.set_updated_at();

create table public.advisory_recommendations (
  request_id uuid not null references public.advisory_requests (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (request_id, artwork_id)
);

-- ---------------------------------------------------------------------------
-- Inquiries: contact form, "ask about this artwork", "contact an advisor"
-- ---------------------------------------------------------------------------
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  type public.inquiry_type not null,
  user_id uuid references auth.users (id) on delete set null,
  artwork_id uuid references public.artworks (id) on delete set null,
  name text not null,
  email extensions.citext not null,
  phone text,
  subject text,
  message text not null check (length(message) between 5 and 5000),
  status public.inquiry_status not null default 'new',
  staff_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inquiries_status_idx on public.inquiries (status, created_at desc);
create trigger inquiries_updated_at before update on public.inquiries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Customer support tickets
-- ---------------------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  subject text not null check (length(subject) between 3 and 200),
  category text not null default 'general',
  status public.ticket_status not null default 'open',
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, last_message_at desc);
create index support_tickets_status_idx on public.support_tickets (status, last_message_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  is_staff boolean not null default false,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- ---------------------------------------------------------------------------
-- In-app notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique,
  status public.subscriber_status not null default 'subscribed',
  source text,
  unsubscribe_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  preheader text,
  body_markdown text not null,
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'failed')),
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  sent_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger newsletter_campaigns_updated_at before update on public.newsletter_campaigns
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- CMS
-- ---------------------------------------------------------------------------
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text,
  cover_image_url text,
  body_markdown text not null default '',
  author_name text,
  tags text[] not null default '{}',
  reading_minutes integer,
  status public.content_status not null default 'draft',
  published_at timestamptz,
  seo_title text,
  seo_description text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index blog_posts_public_idx on public.blog_posts (status, published_at desc);
create trigger blog_posts_updated_at before update on public.blog_posts
  for each row execute function public.set_updated_at();

-- Ordered, toggleable homepage blocks. `type` selects the renderer,
-- `config` holds block-specific options validated in the app.
create table public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  type text not null,
  title text,
  subtitle text,
  config jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger homepage_sections_updated_at before update on public.homepage_sections
  for each row execute function public.set_updated_at();

create table public.homepage_banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement in ('hero', 'announcement', 'promo')),
  eyebrow text,
  title text not null,
  subtitle text,
  image_url text,
  mobile_image_url text,
  cta_label text,
  cta_href text,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index homepage_banners_placement_idx on public.homepage_banners (placement, sort_order);
create trigger homepage_banners_updated_at before update on public.homepage_banners
  for each row execute function public.set_updated_at();

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  author_location text,
  quote text not null,
  rating smallint check (rating is null or rating between 1 and 5),
  avatar_url text,
  artwork_id uuid references public.artworks (id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger testimonials_updated_at before update on public.testimonials
  for each row execute function public.set_updated_at();

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'General',
  question text not null,
  answer_markdown text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index faqs_sort_idx on public.faqs (category, sort_order);
create trigger faqs_updated_at before update on public.faqs
  for each row execute function public.set_updated_at();

create table public.static_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  summary text,
  body_markdown text not null default '',
  seo_title text,
  seo_description text,
  is_published boolean not null default true,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger static_pages_updated_at before update on public.static_pages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Operations: audit log, email log, rate limits, search & analytics events
-- ---------------------------------------------------------------------------
create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_entity_idx on public.admin_audit_logs (entity_type, entity_id);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  template text not null,
  subject text not null,
  -- sent: provider accepted it; failed: provider rejected; skipped: no provider configured
  status text not null check (status in ('sent', 'failed', 'skipped')),
  provider text,
  provider_message_id text,
  error text,
  related_type text,
  related_id text,
  created_at timestamptz not null default now()
);
create index email_log_created_idx on public.email_log (created_at desc);

create table public.rate_limits (
  bucket_key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket_key, window_start)
);

create table public.search_queries (
  query text primary key,
  search_count integer not null default 1,
  result_count integer not null default 0,
  last_searched_at timestamptz not null default now()
);
create index search_queries_popular_idx on public.search_queries (search_count desc) where result_count > 0;

-- First-party funnel events for conversion reporting (written server-side)
create table public.analytics_events (
  id bigint generated always as identity primary key,
  session_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  event text not null check (event in ('page_view', 'product_view', 'add_to_cart', 'begin_checkout', 'purchase')),
  artwork_id uuid references public.artworks (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  path text,
  created_at timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at desc, event);
