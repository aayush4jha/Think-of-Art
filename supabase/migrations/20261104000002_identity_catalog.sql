-- =============================================================================
-- Identity (profiles, roles, addresses), settings and the catalog
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Profiles: one row per auth user, created by trigger on auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email extensions.citext,
  full_name text,
  phone text,
  avatar_url text,
  is_blocked boolean not null default false,
  blocked_reason text,
  marketing_opt_in boolean not null default false,
  notify_price_drops boolean not null default true,
  notify_order_updates boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (email);
create index profiles_name_trgm_idx on public.profiles using gin (full_name extensions.gin_trgm_ops);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Elevated roles only. Every signed-in user is implicitly a customer.
create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- ---------------------------------------------------------------------------
-- Authorization helpers (security definer so they can read user_roles under RLS)
-- ---------------------------------------------------------------------------
create or replace function public.has_role(_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = _role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = 'admin'
  );
$$;

-- Staff = anyone who works in the admin panel (admin or staff)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role in ('admin', 'staff')
  );
$$;

-- ---------------------------------------------------------------------------
-- Addresses
-- ---------------------------------------------------------------------------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text,
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  landmark text,
  city text not null,
  state text not null,
  postal_code text not null check (postal_code ~ '^[1-9][0-9]{5}$'),
  country text not null default 'IN',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;
create trigger addresses_updated_at before update on public.addresses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Platform settings: key/value JSON, typed and validated in the app layer.
-- is_public rows are readable by anyone (site name, social links, policies…).
-- ---------------------------------------------------------------------------
create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger platform_settings_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Categories & subcategories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  image_url text,
  seo_title text,
  seo_description text,
  -- Optional GST override for this category (e.g. prints vs originals)
  gst_rate_percent numeric(5, 2) check (gst_rate_percent between 0 and 100),
  show_in_nav boolean not null default true,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order, name);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug)
);
create index subcategories_category_idx on public.subcategories (category_id, sort_order);
create trigger subcategories_updated_at before update on public.subcategories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Taxonomy terms: styles, mediums, subjects, colours — managed in admin
-- ---------------------------------------------------------------------------
create table public.taxonomy_terms (
  id uuid primary key default gen_random_uuid(),
  kind public.term_kind not null,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  image_url text,
  hex_color text check (hex_color is null or hex_color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);
create index taxonomy_terms_kind_idx on public.taxonomy_terms (kind, sort_order);
create trigger taxonomy_terms_updated_at before update on public.taxonomy_terms
  for each row execute function public.set_updated_at();

-- A category can be "term-backed": its listing shows every artwork carrying
-- that style/subject term (e.g. "Abstract Art" -> style:abstract), regardless
-- of the artwork's primary category. Artworks are only assigned to primary
-- categories (term_id is null).
alter table public.categories
  add column term_id uuid references public.taxonomy_terms (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Artworks
-- ---------------------------------------------------------------------------
create table public.artworks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sku text unique,
  title text not null,
  category_id uuid not null references public.categories (id) on delete restrict,
  subcategory_id uuid references public.subcategories (id) on delete set null,
  description text,
  -- Money is stored in paise (integer) everywhere
  price_paise bigint not null check (price_paise > 0),
  sale_price_paise bigint check (sale_price_paise is null or sale_price_paise > 0),
  edition_type public.edition_type not null default 'original',
  edition_size integer check (edition_size is null or edition_size > 0),
  edition_number text,
  material text,                                 -- surface/support, e.g. "Canvas"
  width_cm numeric(7, 2) not null check (width_cm > 0),
  height_cm numeric(7, 2) not null check (height_cm > 0),
  depth_cm numeric(7, 2) check (depth_cm is null or depth_cm >= 0),
  weight_kg numeric(7, 2) check (weight_kg is null or weight_kg >= 0),
  orientation public.orientation not null default 'portrait',
  -- small: longest side ≤ 60cm, medium: ≤ 120cm, large: > 120cm
  size_class text generated always as (
    case
      when greatest(width_cm, height_cm) <= 60 then 'small'
      when greatest(width_cm, height_cm) <= 120 then 'medium'
      else 'large'
    end
  ) stored,
  year_created integer check (year_created between 1000 and 2100),
  is_framed boolean not null default false,
  framing_details text,
  ready_to_hang boolean not null default false,
  has_certificate boolean not null default true,
  authenticity_details text,
  shipping_details text,
  ships_in_days integer not null default 5 check (ships_in_days between 0 and 90),
  stock_quantity integer not null default 1 check (stock_quantity >= 0),
  max_per_order integer not null default 1 check (max_per_order between 1 and 100),
  low_stock_threshold integer not null default 1 check (low_stock_threshold >= 0),
  status public.artwork_status not null default 'draft',
  is_featured boolean not null default false,
  is_bestseller boolean not null default false,
  is_trending boolean not null default false,
  view_count integer not null default 0,
  sales_count integer not null default 0,
  wishlist_count integer not null default 0,
  avg_rating numeric(3, 2) not null default 0,
  review_count integer not null default 0,
  -- Denormalised for fast filtering; maintained by trigger from artwork_attributes
  attribute_term_ids uuid[] not null default '{}',
  search_document tsvector,
  seo_title text,
  seo_description text,
  published_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint artworks_sale_below_price check (sale_price_paise is null or sale_price_paise < price_paise),
  constraint artworks_original_single check (edition_type <> 'original' or stock_quantity <= 1)
);
create index artworks_public_idx on public.artworks (status, published_at desc);
create index artworks_category_idx on public.artworks (category_id, subcategory_id);
create index artworks_price_idx on public.artworks ((coalesce(sale_price_paise, price_paise)));
create index artworks_terms_idx on public.artworks using gin (attribute_term_ids);
create index artworks_search_idx on public.artworks using gin (search_document);
create index artworks_title_trgm_idx on public.artworks using gin (title extensions.gin_trgm_ops);
create index artworks_flags_idx on public.artworks (is_featured, is_bestseller, is_trending) where status = 'published';
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at();

create table public.artwork_images (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  storage_path text,          -- path within the 'artworks' bucket (null for external URLs)
  url text not null,
  alt_text text,
  width integer,
  height integer,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index artwork_images_artwork_idx on public.artwork_images (artwork_id, sort_order);
create unique index artwork_images_one_primary_idx on public.artwork_images (artwork_id) where is_primary;

create table public.artwork_attributes (
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  term_id uuid not null references public.taxonomy_terms (id) on delete cascade,
  primary key (artwork_id, term_id)
);
create index artwork_attributes_term_idx on public.artwork_attributes (term_id);

-- ---------------------------------------------------------------------------
-- Curated collections
-- ---------------------------------------------------------------------------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  subtitle text,
  description text,
  cover_image_url text,
  -- Optional rule-based membership, applied in addition to hand-picked artworks
  rules jsonb not null default '{}'::jsonb,  -- { "max_price_paise": 500000, "category_slug": "…" }
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger collections_updated_at before update on public.collections
  for each row execute function public.set_updated_at();

create table public.collection_artworks (
  collection_id uuid not null references public.collections (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, artwork_id)
);
create index collection_artworks_artwork_idx on public.collection_artworks (artwork_id);
