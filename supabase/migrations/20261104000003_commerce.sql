-- =============================================================================
-- Commerce: carts, wishlists, coupons, orders, payments, refunds, shipments.
-- All money in paise.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Carts — one per user, or one per guest token (httpOnly cookie)
-- ---------------------------------------------------------------------------
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete cascade,
  guest_token_hash text unique,
  coupon_code extensions.citext,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint carts_owner check ((user_id is not null) <> (guest_token_hash is not null))
);
create trigger carts_updated_at before update on public.carts
  for each row execute function public.set_updated_at();

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  quantity integer not null default 1 check (quantity between 1 and 100),
  added_at timestamptz not null default now(),
  unique (cart_id, artwork_id)
);
create index cart_items_artwork_idx on public.cart_items (artwork_id);

-- ---------------------------------------------------------------------------
-- Wishlists (logged-in users)
-- ---------------------------------------------------------------------------
create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  share_token text unique,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger wishlists_updated_at before update on public.wishlists
  for each row execute function public.set_updated_at();

create table public.wishlist_items (
  wishlist_id uuid not null references public.wishlists (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  price_at_add_paise bigint,
  notify_on_change boolean not null default true,
  added_at timestamptz not null default now(),
  primary key (wishlist_id, artwork_id)
);
create index wishlist_items_artwork_idx on public.wishlist_items (artwork_id);

-- ---------------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------------
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique check (code ~ '^[A-Za-z0-9_-]{3,32}$'),
  description text,
  discount_type public.coupon_type not null,
  -- percentage: 1..100 ; fixed: amount in paise
  discount_value bigint not null check (discount_value > 0),
  max_discount_paise bigint check (max_discount_paise is null or max_discount_paise > 0),
  min_cart_paise bigint not null default 0 check (min_cart_paise >= 0),
  first_order_only boolean not null default false,
  category_id uuid references public.categories (id) on delete cascade,
  starts_at timestamptz,
  expires_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  per_user_limit integer check (per_user_limit is null or per_user_limit > 0),
  used_count integer not null default 0 check (used_count >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_percentage_range check (discount_type <> 'percentage' or discount_value between 1 and 100),
  constraint coupons_dates check (starts_at is null or expires_at is null or starts_at < expires_at)
);
create trigger coupons_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 10001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  -- Guest lookups: sha256 of a random token emailed to the customer
  access_token_hash text,
  idempotency_key text not null unique,
  email extensions.citext not null,
  phone text not null,
  customer_name text not null,
  shipping_address jsonb not null,
  billing_address jsonb not null,
  delivery_method public.delivery_method not null default 'standard',
  payment_method public.payment_method not null,
  status public.order_status not null default 'pending_payment',
  payment_status public.payment_status not null default 'unpaid',
  currency text not null default 'INR',
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  shipping_paise bigint not null default 0 check (shipping_paise >= 0),
  cod_fee_paise bigint not null default 0 check (cod_fee_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  refunded_paise bigint not null default 0 check (refunded_paise >= 0),
  prices_include_tax boolean not null default true,
  tax_breakdown jsonb not null default '{}'::jsonb,
  coupon_id uuid references public.coupons (id) on delete set null,
  coupon_code extensions.citext,
  customer_note text,
  gstin text,
  reservation_expires_at timestamptz,
  needs_attention boolean not null default false,
  attention_reason text,
  estimated_delivery_date date,
  placed_at timestamptz not null default now(),
  confirmed_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_email_idx on public.orders (email);
create index orders_pending_expiry_idx on public.orders (reservation_expires_at) where status = 'pending_payment';
create index orders_created_idx on public.orders (created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  artwork_id uuid references public.artworks (id) on delete set null,
  -- Snapshot of what was bought
  title text not null,
  image_url text,
  edition_type public.edition_type not null,
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  quantity integer not null check (quantity > 0),
  line_subtotal_paise bigint not null check (line_subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0),
  tax_rate_percent numeric(5, 2) not null default 0,
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_artwork_idx on public.order_items (artwork_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text,
  is_customer_visible boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- Internal (staff-only) notes on an order
create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index order_notes_order_idx on public.order_notes (order_id, created_at);

create table public.coupon_usage (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  email extensions.citext not null,
  discount_paise bigint not null,
  created_at timestamptz not null default now()
);
create index coupon_usage_coupon_idx on public.coupon_usage (coupon_id, user_id);
create index coupon_usage_email_idx on public.coupon_usage (coupon_id, email);

-- ---------------------------------------------------------------------------
-- Payments — written only by the server (service role)
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  provider public.payment_method not null,
  provider_order_id text unique,
  provider_payment_id text unique,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null default 'INR',
  status public.payment_record_status not null default 'created',
  method text,                -- upi / card / netbanking / wallet / cod
  signature_verified boolean not null default false,
  error_code text,
  error_description text,
  raw jsonb,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id, created_at desc);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Webhook de-duplication: one row per provider event id
create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  processing_error text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  payment_id uuid references public.payments (id) on delete set null,
  amount_paise bigint not null check (amount_paise > 0),
  reason text not null,
  status public.refund_status not null default 'pending',
  provider_refund_id text unique,
  error_description text,
  initiated_by uuid references auth.users (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index refunds_order_idx on public.refunds (order_id);
create trigger refunds_updated_at before update on public.refunds
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Shipments
-- ---------------------------------------------------------------------------
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null default 'manual',     -- 'shiprocket' | 'manual'
  courier_name text,
  tracking_number text,
  tracking_url text,
  provider_order_id text,
  provider_shipment_id text,
  status public.shipment_status not null default 'pending',
  -- [{ "at": "…", "status": "…", "location": "…", "description": "…" }]
  events jsonb not null default '[]'::jsonb,
  estimated_delivery_date date,
  shipped_at timestamptz,
  delivered_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shipments_order_idx on public.shipments (order_id);
create index shipments_tracking_idx on public.shipments (tracking_number);
create trigger shipments_updated_at before update on public.shipments
  for each row execute function public.set_updated_at();
