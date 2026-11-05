-- =============================================================================
-- Row Level Security
--
-- Principles
--   * Every table has RLS enabled. No policy = no access for anon/authenticated.
--   * Customers see only their own private rows.
--   * Staff (admin/staff roles) manage catalogue, orders and content.
--   * Payments, webhook events, rate limits, coupon usage and order creation
--     are written by server code with the service role only.
-- =============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'user_roles', 'addresses', 'platform_settings', 'categories', 'subcategories', 'taxonomy_terms',
    'artworks', 'artwork_images', 'artwork_attributes',
    'collections', 'collection_artworks', 'carts', 'cart_items', 'wishlists', 'wishlist_items', 'coupons',
    'orders', 'order_items', 'order_status_history', 'order_notes', 'coupon_usage', 'payments',
    'payment_webhook_events', 'refunds', 'shipments', 'reviews',
    'recently_viewed', 'advisory_requests', 'advisory_recommendations', 'inquiries', 'support_tickets',
    'support_messages', 'notifications', 'newsletter_subscribers', 'newsletter_campaigns', 'blog_posts',
    'homepage_sections', 'homepage_banners', 'testimonials', 'faqs', 'static_pages', 'admin_audit_logs',
    'email_log', 'rate_limits', 'search_queries', 'analytics_events'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create policy "profiles: read own or staff" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_staff());
create policy "profiles: update own or staff" on public.profiles
  for update to authenticated using (id = (select auth.uid()) or public.is_staff())
  with check (id = (select auth.uid()) or public.is_staff());

create policy "user_roles: read own or staff" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "user_roles: admin manages" on public.user_roles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "addresses: owner" on public.addresses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "addresses: staff read" on public.addresses
  for select to authenticated using (public.is_staff());

create policy "settings: public keys readable" on public.platform_settings
  for select to anon, authenticated using (is_public or public.is_staff());
create policy "settings: admin manages" on public.platform_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create policy "categories: public read active" on public.categories
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "categories: staff manage" on public.categories
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "subcategories: public read active" on public.subcategories
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "subcategories: staff manage" on public.subcategories
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "terms: public read active" on public.taxonomy_terms
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "terms: staff manage" on public.taxonomy_terms
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "artworks: public read published" on public.artworks
  for select to anon, authenticated
  using (status = 'published' or public.is_staff());
create policy "artworks: staff manage" on public.artworks
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "artwork images: visible with artwork" on public.artwork_images
  for select to anon, authenticated
  using (exists (select 1 from public.artworks a where a.id = artwork_id));
create policy "artwork images: staff manage" on public.artwork_images
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "artwork attributes: visible with artwork" on public.artwork_attributes
  for select to anon, authenticated
  using (exists (select 1 from public.artworks a where a.id = artwork_id));
create policy "artwork attributes: staff manage" on public.artwork_attributes
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "collections: public read active" on public.collections
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "collections: staff manage" on public.collections
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "collection artworks: public read" on public.collection_artworks
  for select to anon, authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id));
create policy "collection artworks: staff manage" on public.collection_artworks
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Carts & wishlists (guest carts are handled server-side with the service role)
-- ---------------------------------------------------------------------------
create policy "carts: owner" on public.carts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and guest_token_hash is null);

create policy "cart items: owner" on public.cart_items
  for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

create policy "wishlists: owner" on public.wishlists
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "wishlist items: owner" on public.wishlist_items
  for all to authenticated
  using (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())))
  with check (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Orders & money (read-only for customers; written by the server)
-- ---------------------------------------------------------------------------
create policy "coupons: staff manage" on public.coupons
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "coupon usage: staff read" on public.coupon_usage
  for select to authenticated using (public.is_staff());

create policy "orders: customer reads own" on public.orders
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
-- Staff edit operational fields directly (notes, attention flags, delivery date).
-- Status changes go through server functions so stock stays consistent.
create policy "orders: staff update" on public.orders
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "order items: visible with order" on public.order_items
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
    or public.is_staff()
  );

create policy "order history: visible with order" on public.order_status_history
  for select to authenticated
  using (
    public.is_staff()
    or (is_customer_visible and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())))
  );

create policy "order notes: staff" on public.order_notes
  for all to authenticated using (public.is_staff()) with check (public.is_staff() and author_id = (select auth.uid()));

create policy "payments: customer reads own" on public.payments
  for select to authenticated
  using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

create policy "webhook events: staff read" on public.payment_webhook_events
  for select to authenticated using (public.is_staff());

create policy "refunds: customer reads own" on public.refunds
  for select to authenticated
  using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

create policy "shipments: customer reads own" on public.shipments
  for select to authenticated
  using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "shipments: staff manage" on public.shipments
  for all to authenticated using (public.is_staff()) with check (public.is_staff());


-- ---------------------------------------------------------------------------
-- Engagement
-- ---------------------------------------------------------------------------
create policy "reviews: public reads approved" on public.reviews
  for select to anon, authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or public.is_staff());
create policy "reviews: author writes" on public.reviews
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reviews: author edits" on public.reviews
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reviews: author deletes" on public.reviews
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "reviews: staff moderate" on public.reviews
  for all to authenticated using (public.is_staff()) with check (public.is_staff());


create policy "recently viewed: own" on public.recently_viewed
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "advisory: requester reads own" on public.advisory_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff() or public.has_role('advisor'));
create policy "advisory: staff & advisors manage" on public.advisory_requests
  for update to authenticated
  using (public.is_staff() or public.has_role('advisor'))
  with check (public.is_staff() or public.has_role('advisor'));

create policy "advisory recs: visible with request" on public.advisory_recommendations
  for select to authenticated
  using (
    public.is_staff() or public.has_role('advisor')
    or exists (select 1 from public.advisory_requests r where r.id = request_id and r.user_id = (select auth.uid()))
  );
create policy "advisory recs: staff & advisors manage" on public.advisory_recommendations
  for all to authenticated
  using (public.is_staff() or public.has_role('advisor'))
  with check (public.is_staff() or public.has_role('advisor'));

create policy "inquiries: staff manage" on public.inquiries
  for all to authenticated using (public.is_staff() or public.has_role('advisor'))
  with check (public.is_staff() or public.has_role('advisor'));
create policy "inquiries: author reads own" on public.inquiries
  for select to authenticated using (user_id = (select auth.uid()));

create policy "tickets: owner reads" on public.support_tickets
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "tickets: owner opens" on public.support_tickets
  for insert to authenticated with check (user_id = (select auth.uid()) and status = 'open');
create policy "tickets: staff manage" on public.support_tickets
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "ticket messages: visible with ticket" on public.support_messages
  for select to authenticated
  using (public.is_staff() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())));
create policy "ticket messages: owner replies" on public.support_messages
  for insert to authenticated
  with check (
    author_id = (select auth.uid()) and is_staff = false
    and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid()) and t.status <> 'closed')
  );
create policy "ticket messages: staff reply" on public.support_messages
  for insert to authenticated with check (public.is_staff() and author_id = (select auth.uid()));

create policy "notifications: own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "newsletter: staff manage" on public.newsletter_subscribers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "campaigns: staff manage" on public.newsletter_campaigns
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create policy "blog: public reads published" on public.blog_posts
  for select to anon, authenticated
  using ((status = 'published' and published_at <= now()) or public.is_staff());
create policy "blog: staff manage" on public.blog_posts
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "home sections: public read active" on public.homepage_sections
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "home sections: staff manage" on public.homepage_sections
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "banners: public read live" on public.homepage_banners
  for select to anon, authenticated
  using (
    (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()))
    or public.is_staff()
  );
create policy "banners: staff manage" on public.homepage_banners
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "testimonials: public read active" on public.testimonials
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "testimonials: staff manage" on public.testimonials
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "faqs: public read active" on public.faqs
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "faqs: staff manage" on public.faqs
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "pages: public read published" on public.static_pages
  for select to anon, authenticated using (is_published or public.is_staff());
create policy "pages: staff manage" on public.static_pages
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Operations
-- ---------------------------------------------------------------------------
create policy "audit log: staff read" on public.admin_audit_logs
  for select to authenticated using (public.is_staff());
create policy "email log: staff read" on public.email_log
  for select to authenticated using (public.is_staff());
create policy "search queries: popular are public" on public.search_queries
  for select to anon, authenticated using (result_count > 0);
-- rate_limits, analytics_events: service role only (no policies)

-- Helper functions used by policies must stay callable
grant execute on function public.has_role(public.app_role) to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.is_staff() to anon, authenticated, service_role;
