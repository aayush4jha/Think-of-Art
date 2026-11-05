-- =============================================================================
-- Business functions: catalog views & search, order lifecycle, payments,
-- rate limiting, reporting.
--
-- Functions that mutate money, stock or roles are granted to service_role only
-- and are called from server code after it has authorised the request.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Catalog card view (security_invoker: RLS of the caller applies)
-- ---------------------------------------------------------------------------
create or replace view public.artwork_cards
with (security_invoker = true)
as
select
  a.id,
  a.slug,
  a.title,
  a.status,
  a.price_paise,
  a.sale_price_paise,
  coalesce(a.sale_price_paise, a.price_paise) as effective_price_paise,
  a.edition_type,
  a.stock_quantity,
  a.is_framed,
  a.width_cm,
  a.height_cm,
  a.depth_cm,
  a.orientation,
  a.size_class,
  a.year_created,
  a.material,
  a.is_featured,
  a.is_bestseller,
  a.is_trending,
  a.avg_rating,
  a.review_count,
  a.sales_count,
  a.view_count,
  a.wishlist_count,
  a.attribute_term_ids,
  a.search_document,
  a.published_at,
  a.created_at,
  a.category_id,
  a.subcategory_id,
  c.slug as category_slug,
  c.name as category_name,
  img.url as image_url,
  img.width as image_width,
  img.height as image_height,
  img.alt_text as image_alt,
  img2.url as secondary_image_url,
  med.name as medium_name
from public.artworks a
join public.categories c on c.id = a.category_id
left join lateral (
  select i.url, i.width, i.height, i.alt_text
    from public.artwork_images i
   where i.artwork_id = a.id
   order by i.is_primary desc, i.sort_order, i.created_at
   limit 1
) img on true
left join lateral (
  select i.url
    from public.artwork_images i
   where i.artwork_id = a.id and not i.is_primary
   order by i.sort_order, i.created_at
   limit 1
) img2 on true
left join lateral (
  select t.name
    from public.taxonomy_terms t
   where t.kind = 'medium' and t.id = any (a.attribute_term_ids)
   order by t.sort_order
   limit 1
) med on true;

-- Prefix-matching tsquery from free text: "abst lands" -> 'abst':* & 'land':*
create or replace function public.prefix_tsquery(p_text text)
returns tsquery
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(trim(p_text), '') = '' then null
    else nullif(
      (
        select string_agg(quote_literal(w) || ':*', ' & ')
          from regexp_split_to_table(lower(extensions.unaccent(p_text)), '[^a-z0-9]+') as w
         where length(w) > 0
      ), ''
    )::tsquery
  end;
$$;

-- ---------------------------------------------------------------------------
-- Faceted catalogue search. Returns card rows plus total_count for paging.
-- Within a facet values are OR-ed; across facets they are AND-ed.
-- ---------------------------------------------------------------------------
create or replace function public.search_artworks(
  p_query text default null,
  p_category_slug text default null,
  p_subcategory_slug text default null,
  p_style_slugs text[] default null,
  p_medium_slugs text[] default null,
  p_subject_slugs text[] default null,
  p_color_slugs text[] default null,
  p_orientations public.orientation[] default null,
  p_sizes text[] default null,
  p_edition_types public.edition_type[] default null,
  p_min_price_paise bigint default null,
  p_max_price_paise bigint default null,
  p_framed boolean default null,
  p_available_only boolean default false,
  p_featured_only boolean default false,
  p_new_arrivals boolean default false,
  p_collection_slug text default null,
  p_exclude_ids uuid[] default null,
  p_sort text default 'recommended',
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  id uuid, slug text, title text, price_paise bigint, sale_price_paise bigint, effective_price_paise bigint,
  edition_type public.edition_type, stock_quantity integer, is_framed boolean,
  width_cm numeric, height_cm numeric, orientation public.orientation, size_class text,
  year_created integer, material text, is_featured boolean, is_bestseller boolean,
  avg_rating numeric, review_count integer, published_at timestamptz,
  category_slug text, category_name text,
  image_url text, image_width integer, image_height integer, image_alt text,
  secondary_image_url text, medium_name text, total_count bigint
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tsq tsquery := public.prefix_tsquery(p_query);
  v_q text := nullif(trim(coalesce(p_query, '')), '');
  v_style uuid[]; v_medium uuid[]; v_subject uuid[]; v_color uuid[];
  v_collection_id uuid;
  v_rules jsonb := '{}'::jsonb;
  v_category_term uuid;
begin
  if p_category_slug is not null then
    select c.term_id into v_category_term from public.categories c where c.slug = p_category_slug;
  end if;
  if p_style_slugs is not null and cardinality(p_style_slugs) > 0 then
    select array_agg(t.id) into v_style from public.taxonomy_terms t where t.kind = 'style' and t.slug = any (p_style_slugs);
    v_style := coalesce(v_style, '{}');
  end if;
  if p_medium_slugs is not null and cardinality(p_medium_slugs) > 0 then
    select array_agg(t.id) into v_medium from public.taxonomy_terms t where t.kind = 'medium' and t.slug = any (p_medium_slugs);
    v_medium := coalesce(v_medium, '{}');
  end if;
  if p_subject_slugs is not null and cardinality(p_subject_slugs) > 0 then
    select array_agg(t.id) into v_subject from public.taxonomy_terms t where t.kind = 'subject' and t.slug = any (p_subject_slugs);
    v_subject := coalesce(v_subject, '{}');
  end if;
  if p_color_slugs is not null and cardinality(p_color_slugs) > 0 then
    select array_agg(t.id) into v_color from public.taxonomy_terms t where t.kind = 'color' and t.slug = any (p_color_slugs);
    v_color := coalesce(v_color, '{}');
  end if;
  if p_collection_slug is not null then
    select c.id, c.rules into v_collection_id, v_rules from public.collections c where c.slug = p_collection_slug and c.is_active;
    if not found then
      return;
    end if;
  end if;

  return query
  with filtered as (
    select ac.*,
           case when v_tsq is not null then ts_rank(ac.search_document, v_tsq) else 0 end as rank
      from public.artwork_cards ac
     where ac.status = 'published'
       and (p_category_slug is null or ac.category_slug = p_category_slug or (v_category_term is not null and v_category_term = any (ac.attribute_term_ids)))
       and (p_subcategory_slug is null or exists (
             select 1 from public.subcategories s where s.id = ac.subcategory_id and s.slug = p_subcategory_slug))
       and (v_style is null or ac.attribute_term_ids && v_style)
       and (v_medium is null or ac.attribute_term_ids && v_medium)
       and (v_subject is null or ac.attribute_term_ids && v_subject)
       and (v_color is null or ac.attribute_term_ids && v_color)
       and (p_orientations is null or cardinality(p_orientations) = 0 or ac.orientation = any (p_orientations))
       and (p_sizes is null or cardinality(p_sizes) = 0 or ac.size_class = any (p_sizes))
       and (p_edition_types is null or cardinality(p_edition_types) = 0 or ac.edition_type = any (p_edition_types))
       and (p_min_price_paise is null or ac.effective_price_paise >= p_min_price_paise)
       and (p_max_price_paise is null or ac.effective_price_paise <= p_max_price_paise)
       and (p_framed is null or ac.is_framed = p_framed)
       and (not p_available_only or ac.stock_quantity > 0)
       and (not p_featured_only or ac.is_featured)
       and (not p_new_arrivals or ac.published_at >= now() - interval '45 days')
       and (p_exclude_ids is null or not (ac.id = any (p_exclude_ids)))
       and (
         v_q is null
         or ac.search_document @@ v_tsq
         or ac.title operator(extensions.%) v_q
       )
       and (
         p_collection_slug is null
         or exists (select 1 from public.collection_artworks ca where ca.collection_id = v_collection_id and ca.artwork_id = ac.id)
         or (
           v_rules <> '{}'::jsonb
           and (v_rules ->> 'max_price_paise' is null or ac.effective_price_paise <= (v_rules ->> 'max_price_paise')::bigint)
           and (v_rules ->> 'min_price_paise' is null or ac.effective_price_paise >= (v_rules ->> 'min_price_paise')::bigint)
           and (v_rules ->> 'category_slug' is null or ac.category_slug = v_rules ->> 'category_slug')
           and (v_rules ->> 'edition_type' is null or ac.edition_type::text = v_rules ->> 'edition_type')
           and (v_rules ->> 'term_slug' is null or exists (
                 select 1 from public.taxonomy_terms t
                  where t.slug = v_rules ->> 'term_slug' and t.id = any (ac.attribute_term_ids)))
         )
       )
  )
  select f.id, f.slug, f.title, f.price_paise, f.sale_price_paise, f.effective_price_paise,
         f.edition_type, f.stock_quantity, f.is_framed, f.width_cm, f.height_cm, f.orientation, f.size_class,
         f.year_created, f.material, f.is_featured, f.is_bestseller, f.avg_rating, f.review_count, f.published_at,
         f.category_slug, f.category_name,
         f.image_url, f.image_width, f.image_height, f.image_alt, f.secondary_image_url, f.medium_name,
         count(*) over () as total_count
    from filtered f
   order by
     case when p_sort = 'recommended' then (f.stock_quantity > 0)::int end desc nulls last,
     case when v_tsq is not null and p_sort = 'recommended' then f.rank end desc nulls last,
     case when p_sort = 'recommended' then
       (f.is_featured::int * 50 + f.is_trending::int * 20 + f.sales_count * 6 + f.wishlist_count * 3
        + least(f.view_count, 5000) * 0.02 + f.avg_rating * 2)
     end desc nulls last,
     case when p_sort = 'newest' then f.published_at end desc nulls last,
     case when p_sort = 'price_asc' then f.effective_price_paise end asc nulls last,
     case when p_sort = 'price_desc' then f.effective_price_paise end desc nulls last,
     case when p_sort = 'popular' then f.view_count + f.wishlist_count * 10 end desc nulls last,
     case when p_sort = 'bestselling' then f.sales_count end desc nulls last,
     f.published_at desc nulls last,
     f.id
   limit greatest(1, least(p_limit, 96))
  offset greatest(0, p_offset);
end;
$$;

-- Autocomplete payload for the search box
create or replace function public.search_suggestions(p_query text, p_limit integer default 5)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_q text := nullif(trim(coalesce(p_query, '')), '');
  v_tsq tsquery := public.prefix_tsquery(p_query);
  v_result jsonb;
begin
  if v_q is null or length(v_q) < 2 then
    return jsonb_build_object('artworks', '[]'::jsonb, 'categories', '[]'::jsonb, 'terms', '[]'::jsonb);
  end if;

  select jsonb_build_object(
    'artworks', coalesce((
      select jsonb_agg(x) from (
        select ac.slug, ac.title, ac.image_url, ac.effective_price_paise
          from public.artwork_cards ac
         where ac.status = 'published'
           and (ac.search_document @@ v_tsq or ac.title operator(extensions.%) v_q)
         order by ts_rank(ac.search_document, v_tsq) desc, extensions.similarity(ac.title, v_q) desc
         limit p_limit
      ) x), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(x) from (
        select c.slug, c.name
          from public.categories c
         where c.is_active and c.name ilike '%' || v_q || '%'
         order by c.sort_order
         limit p_limit
      ) x), '[]'::jsonb),
    'terms', coalesce((
      select jsonb_agg(x) from (
        select t.kind, t.slug, t.name
          from public.taxonomy_terms t
         where t.is_active and t.name ilike '%' || v_q || '%'
         order by t.kind, t.sort_order
         limit p_limit
      ) x), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window). Returns true when the call is allowed.
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits (bucket_key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (bucket_key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;

  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_limit;
end;
$$;

create or replace function public.record_search(p_query text, p_result_count integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.search_queries (query, search_count, result_count, last_searched_at)
  values (lower(trim(p_query)), 1, p_result_count, now())
  on conflict (query) do update
    set search_count = public.search_queries.search_count + 1,
        result_count = excluded.result_count,
        last_searched_at = now();
$$;

create or replace function public.increment_artwork_view(p_artwork_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.artworks set view_count = view_count + 1 where id = p_artwork_id and status = 'published';
$$;

-- ---------------------------------------------------------------------------
-- Order lifecycle
-- ---------------------------------------------------------------------------

-- Restock items and release coupon usage of an order that will not be fulfilled.
create or replace function public.release_order_reservation(
  p_order_id uuid,
  p_new_status public.order_status,
  p_reason text,
  p_actor uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_usage public.coupon_usage%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if v_order.status in ('cancelled', 'expired', 'payment_failed', 'returned', 'delivered', 'shipped', 'out_for_delivery') then
    raise exception 'ORDER_NOT_RELEASABLE: order is %', v_order.status;
  end if;

  -- Lock artworks in id order to avoid deadlocks with concurrent checkouts
  perform 1 from public.artworks
   where id in (select artwork_id from public.order_items where order_id = p_order_id)
   order by id for update;

  update public.artworks a
     set stock_quantity = a.stock_quantity + oi.quantity,
         sales_count = case when v_order.status <> 'pending_payment' then greatest(0, a.sales_count - oi.quantity) else a.sales_count end
    from public.order_items oi
   where oi.order_id = p_order_id and oi.artwork_id = a.id;

  select * into v_usage from public.coupon_usage where order_id = p_order_id;
  if found then
    update public.coupons set used_count = greatest(0, used_count - 1) where id = v_usage.coupon_id;
    delete from public.coupon_usage where id = v_usage.id;
  end if;

  update public.orders
     set status = p_new_status,
         reservation_expires_at = null,
         cancelled_at = case when p_new_status = 'cancelled' then now() else cancelled_at end,
         cancel_reason = p_reason,
         payment_status = case when payment_status in ('unpaid', 'pending') and p_new_status <> 'cancelled' then 'failed' else payment_status end
   where id = p_order_id;

  insert into public.order_status_history (order_id, status, note, created_by)
  values (p_order_id, p_new_status, p_reason, p_actor);
end;
$$;

-- Atomically validate stock/prices/coupon and create an order.
-- The caller (server) passes amounts it computed from fresh DB reads; this
-- function re-checks the authoritative values under row locks.
create or replace function public.place_order(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing record;
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_art record;
  v_coupon public.coupons%rowtype;
  v_user uuid := nullif(p ->> 'user_id', '')::uuid;
  v_email text := lower(p ->> 'email');
  v_uses integer;
  v_prior integer;
  v_method public.payment_method := (p ->> 'payment_method')::public.payment_method;
  v_is_cod boolean := v_method = 'cod';
  v_item_count integer := 0;
begin
  -- Idempotency: the same checkout submission never creates two orders
  select id, order_number, status into v_existing
    from public.orders where idempotency_key = p ->> 'idempotency_key';
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number,
                              'status', v_existing.status, 'duplicate', true);
  end if;

  if jsonb_array_length(coalesce(p -> 'items', '[]'::jsonb)) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  -- Lock every artwork row in a stable order and verify it is purchasable
  for v_item in
    select value from jsonb_array_elements(p -> 'items') order by value ->> 'artwork_id'
  loop
    select a.id, a.title, a.status, a.stock_quantity, a.max_per_order,
           coalesce(a.sale_price_paise, a.price_paise) as unit_price
      into v_art
      from public.artworks a
     where a.id = (v_item ->> 'artwork_id')::uuid
       for update;

    if not found or v_art.status <> 'published' then
      raise exception 'UNAVAILABLE:%', coalesce(v_art.title, v_item ->> 'artwork_id');
    end if;
    if v_art.stock_quantity < (v_item ->> 'quantity')::int then
      raise exception 'OUT_OF_STOCK:%', v_art.title;
    end if;
    if (v_item ->> 'quantity')::int > v_art.max_per_order then
      raise exception 'QUANTITY_LIMIT:%', v_art.title;
    end if;
    if v_art.unit_price <> (v_item ->> 'unit_price_paise')::bigint then
      raise exception 'PRICE_CHANGED:%', v_art.title;
    end if;
    v_item_count := v_item_count + 1;
  end loop;

  -- Coupon validation under lock (usage limits are race-sensitive)
  if nullif(p ->> 'coupon_id', '') is not null then
    select * into v_coupon from public.coupons where id = (p ->> 'coupon_id')::uuid for update;
    if not found or not v_coupon.is_active
       or (v_coupon.starts_at is not null and v_coupon.starts_at > now())
       or (v_coupon.expires_at is not null and v_coupon.expires_at <= now()) then
      raise exception 'COUPON_INVALID';
    end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      raise exception 'COUPON_EXHAUSTED';
    end if;
    if v_coupon.per_user_limit is not null then
      select count(*) into v_uses from public.coupon_usage cu
       where cu.coupon_id = v_coupon.id and (cu.email = v_email or (v_user is not null and cu.user_id = v_user));
      if v_uses >= v_coupon.per_user_limit then
        raise exception 'COUPON_USER_LIMIT';
      end if;
    end if;
    if v_coupon.first_order_only then
      select count(*) into v_prior from public.orders o
       where (o.email = v_email or (v_user is not null and o.user_id = v_user))
         and o.status not in ('pending_payment', 'payment_failed', 'expired', 'cancelled');
      if v_prior > 0 then
        raise exception 'COUPON_FIRST_ORDER_ONLY';
      end if;
    end if;
  end if;

  v_order_number := 'TOA' || nextval('public.order_number_seq')::text;

  insert into public.orders (
    order_number, user_id, access_token_hash, idempotency_key, email, phone, customer_name,
    shipping_address, billing_address, delivery_method, payment_method, status, payment_status,
    subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
    prices_include_tax, tax_breakdown, coupon_id, coupon_code, customer_note, gstin,
    reservation_expires_at, estimated_delivery_date, confirmed_at
  ) values (
    v_order_number, v_user, p ->> 'access_token_hash', p ->> 'idempotency_key', v_email, p ->> 'phone', p ->> 'customer_name',
    p -> 'shipping_address', p -> 'billing_address', (p ->> 'delivery_method')::public.delivery_method, v_method,
    case when v_is_cod then 'confirmed'::public.order_status else 'pending_payment'::public.order_status end,
    case when v_is_cod then 'pending'::public.payment_status else 'unpaid'::public.payment_status end,
    (p ->> 'subtotal_paise')::bigint, (p ->> 'discount_paise')::bigint, (p ->> 'shipping_paise')::bigint,
    (p ->> 'cod_fee_paise')::bigint, (p ->> 'tax_paise')::bigint, (p ->> 'total_paise')::bigint,
    coalesce((p ->> 'prices_include_tax')::boolean, true), coalesce(p -> 'tax_breakdown', '{}'::jsonb),
    case when v_coupon.id is not null then v_coupon.id end,
    case when v_coupon.id is not null then v_coupon.code end,
    nullif(p ->> 'customer_note', ''), nullif(p ->> 'gstin', ''),
    case when v_is_cod then null else now() + make_interval(mins => coalesce((p ->> 'reservation_minutes')::int, 30)) end,
    nullif(p ->> 'estimated_delivery_date', '')::date,
    case when v_is_cod then now() end
  )
  returning id into v_order_id;

  insert into public.order_items (
    order_id, artwork_id, title, image_url, edition_type,
    unit_price_paise, quantity, line_subtotal_paise, discount_paise, tax_paise, tax_rate_percent
  )
  select v_order_id, a.id, a.title,
         (select i.url from public.artwork_images i where i.artwork_id = a.id order by i.is_primary desc, i.sort_order limit 1),
         a.edition_type,
         (x ->> 'unit_price_paise')::bigint, (x ->> 'quantity')::int, (x ->> 'line_subtotal_paise')::bigint,
         coalesce((x ->> 'discount_paise')::bigint, 0), coalesce((x ->> 'tax_paise')::bigint, 0),
         coalesce((x ->> 'tax_rate_percent')::numeric, 0)
    from jsonb_array_elements(p -> 'items') x
    join public.artworks a on a.id = (x ->> 'artwork_id')::uuid;

  -- Reserve stock
  update public.artworks a
     set stock_quantity = a.stock_quantity - (x ->> 'quantity')::int,
         sales_count = case when v_is_cod then a.sales_count + (x ->> 'quantity')::int else a.sales_count end
    from jsonb_array_elements(p -> 'items') x
   where a.id = (x ->> 'artwork_id')::uuid;

  if v_coupon.id is not null then
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    insert into public.coupon_usage (coupon_id, order_id, user_id, email, discount_paise)
    values (v_coupon.id, v_order_id, v_user, v_email, (p ->> 'discount_paise')::bigint);
  end if;

  insert into public.order_status_history (order_id, status, note)
  values (v_order_id,
          case when v_is_cod then 'confirmed'::public.order_status else 'pending_payment'::public.order_status end,
          case when v_is_cod then 'Order confirmed · Cash on delivery' else 'Order placed · awaiting payment' end);

  if v_is_cod then
    insert into public.payments (order_id, provider, amount_paise, status, method)
    values (v_order_id, 'cod', (p ->> 'total_paise')::bigint, 'created', 'cod');
  end if;

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number,
                            'status', case when v_is_cod then 'confirmed' else 'pending_payment' end,
                            'duplicate', false);
end;
$$;

-- Mark an order paid after the server has verified the payment with the
-- provider. Idempotent: repeated calls (redirect + webhook) are no-ops.
create or replace function public.confirm_order_payment(
  p_order_id uuid,
  p_provider public.payment_method,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_paise bigint,
  p_method text default null,
  p_raw jsonb default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment_id uuid;
  v_short integer;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if exists (select 1 from public.payments where provider_payment_id = p_provider_payment_id and status = 'captured') then
    return 'already_processed';
  end if;

  update public.payments
     set provider_payment_id = p_provider_payment_id,
         status = 'captured',
         method = coalesce(p_method, method),
         amount_paise = p_amount_paise,
         signature_verified = true,
         captured_at = now(),
         raw = coalesce(p_raw, raw),
         error_code = null,
         error_description = null
   where order_id = p_order_id and provider_order_id = p_provider_order_id
  returning id into v_payment_id;

  if v_payment_id is null then
    insert into public.payments (order_id, provider, provider_order_id, provider_payment_id, amount_paise,
                                 status, method, signature_verified, captured_at, raw)
    values (p_order_id, p_provider, p_provider_order_id, p_provider_payment_id, p_amount_paise,
            'captured', p_method, true, now(), p_raw)
    returning id into v_payment_id;
  end if;

  if p_amount_paise <> v_order.total_paise then
    update public.orders
       set needs_attention = true,
           attention_reason = format('Captured amount %s paise differs from order total %s paise', p_amount_paise, v_order.total_paise)
     where id = p_order_id;
  end if;

  if v_order.status = 'pending_payment' then
    update public.orders
       set status = 'confirmed', payment_status = 'paid', confirmed_at = now(), reservation_expires_at = null
     where id = p_order_id;
    update public.artworks a
       set sales_count = a.sales_count + oi.quantity
      from public.order_items oi
     where oi.order_id = p_order_id and oi.artwork_id = a.id;
    insert into public.order_status_history (order_id, status, note)
    values (p_order_id, 'confirmed', 'Payment received');
    return 'confirmed';
  end if;

  if v_order.status in ('expired', 'payment_failed', 'cancelled') then
    -- Payment arrived after the reservation lapsed: try to re-reserve stock.
    perform 1 from public.artworks
     where id in (select artwork_id from public.order_items where order_id = p_order_id)
     order by id for update;
    select count(*) into v_short
      from public.order_items oi join public.artworks a on a.id = oi.artwork_id
     where oi.order_id = p_order_id and a.stock_quantity < oi.quantity;

    if v_short = 0 and v_order.status <> 'cancelled' then
      update public.artworks a
         set stock_quantity = a.stock_quantity - oi.quantity, sales_count = a.sales_count + oi.quantity
        from public.order_items oi
       where oi.order_id = p_order_id and oi.artwork_id = a.id;
      update public.orders
         set status = 'confirmed', payment_status = 'paid', confirmed_at = now(),
             cancelled_at = null, cancel_reason = null
       where id = p_order_id;
      insert into public.order_status_history (order_id, status, note)
      values (p_order_id, 'confirmed', 'Payment received after reservation window; stock re-reserved');
      return 'confirmed_late';
    end if;

    update public.orders
       set payment_status = 'paid', needs_attention = true,
           attention_reason = 'Payment captured after the order was closed and stock is no longer available. Refund required.'
     where id = p_order_id;
    return 'needs_refund';
  end if;

  if v_order.payment_status <> 'paid' then
    update public.orders set payment_status = 'paid' where id = p_order_id;
  end if;
  return 'already_processed';
end;
$$;

-- Record a failed payment attempt. The order stays reserved until expiry so
-- the customer can retry.
create or replace function public.record_payment_failure(
  p_order_id uuid,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_error_code text,
  p_error_description text,
  p_raw jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payments
     set status = case when status = 'captured' then status else 'failed' end,
         provider_payment_id = coalesce(provider_payment_id, nullif(p_provider_payment_id, '')),
         error_code = p_error_code,
         error_description = p_error_description,
         raw = coalesce(p_raw, raw)
   where order_id = p_order_id and provider_order_id = p_provider_order_id;

  update public.orders
     set payment_status = 'failed'
   where id = p_order_id and status = 'pending_payment' and payment_status <> 'paid';
end;
$$;

-- Close unpaid orders whose reservation lapsed. Safe to call concurrently.
create or replace function public.expire_pending_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_count integer := 0;
begin
  for v_order in
    select id, payment_status from public.orders
     where status = 'pending_payment' and reservation_expires_at < now()
     order by reservation_expires_at
     for update skip locked
     limit 200
  loop
    perform public.release_order_reservation(
      v_order.id,
      case when v_order.payment_status = 'failed' then 'payment_failed'::public.order_status else 'expired'::public.order_status end,
      'Payment not completed within the reservation window'
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Cancel an order (customer or staff). Restocks; refunds are handled separately.
create or replace function public.cancel_order(
  p_order_id uuid,
  p_reason text,
  p_actor uuid,
  p_by_customer boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if p_by_customer and v_order.status not in ('pending_payment', 'confirmed') then
    raise exception 'CANCEL_NOT_ALLOWED: this order is already being prepared — please contact support';
  end if;
  if v_order.status not in ('pending_payment', 'confirmed', 'processing', 'packed') then
    raise exception 'CANCEL_NOT_ALLOWED: order is %', v_order.status;
  end if;

  perform public.release_order_reservation(p_order_id, 'cancelled', p_reason, p_actor);

  if v_order.payment_status in ('paid', 'partially_refunded') then
    update public.orders
       set needs_attention = true, attention_reason = 'Cancelled after payment — refund pending'
     where id = p_order_id;
  elsif v_order.payment_method = 'cod' then
    update public.orders set payment_status = 'unpaid' where id = p_order_id;
  end if;
end;
$$;

-- Forward-only fulfilment transitions (cancellation goes through cancel_order)
create or replace function public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_note text,
  p_actor uuid,
  p_customer_visible boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_allowed public.order_status[];
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  v_allowed := case v_order.status
    when 'confirmed' then array['processing', 'packed', 'shipped']::public.order_status[]
    when 'processing' then array['packed', 'shipped']::public.order_status[]
    when 'packed' then array['shipped']::public.order_status[]
    when 'shipped' then array['out_for_delivery', 'delivered', 'returned']::public.order_status[]
    when 'out_for_delivery' then array['delivered', 'returned']::public.order_status[]
    when 'delivered' then array['returned']::public.order_status[]
    else array[]::public.order_status[]
  end;

  if not (p_status = any (v_allowed)) then
    raise exception 'INVALID_TRANSITION: % -> %', v_order.status, p_status;
  end if;

  update public.orders
     set status = p_status,
         shipped_at = case when p_status = 'shipped' and shipped_at is null then now() else shipped_at end,
         delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
         payment_status = case when p_status = 'delivered' and payment_method = 'cod' and payment_status = 'pending'
                               then 'paid'::public.payment_status else payment_status end
   where id = p_order_id;

  if p_status = 'delivered' and v_order.payment_method = 'cod' and v_order.payment_status = 'pending' then
    update public.payments
       set status = 'captured', captured_at = now()
     where order_id = p_order_id and provider = 'cod';
  end if;

  insert into public.order_status_history (order_id, status, note, created_by, is_customer_visible)
  values (p_order_id, p_status, p_note, p_actor, p_customer_visible);
end;
$$;

-- Mark a refund processed and roll it into the order totals (idempotent).
create or replace function public.apply_refund(p_refund_id uuid, p_provider_refund_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_refund public.refunds%rowtype;
  v_order public.orders%rowtype;
  v_total_refunded bigint;
begin
  select * into v_refund from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'REFUND_NOT_FOUND';
  end if;
  if v_refund.status = 'processed' then
    return 'already_processed';
  end if;

  update public.refunds
     set status = 'processed', processed_at = now(),
         provider_refund_id = coalesce(p_provider_refund_id, provider_refund_id)
   where id = p_refund_id;

  select * into v_order from public.orders where id = v_refund.order_id for update;
  select coalesce(sum(amount_paise), 0) into v_total_refunded
    from public.refunds where order_id = v_refund.order_id and status = 'processed';

  update public.orders
     set refunded_paise = v_total_refunded,
         payment_status = case when v_total_refunded >= total_paise then 'refunded'::public.payment_status
                               else 'partially_refunded'::public.payment_status end,
         needs_attention = case when attention_reason like '%refund%' then false else needs_attention end
   where id = v_refund.order_id;

  if v_total_refunded >= v_order.total_paise then
    update public.payments set status = 'refunded' where order_id = v_refund.order_id and status = 'captured';
  end if;
  return 'processed';
end;
$$;

-- ---------------------------------------------------------------------------
-- Slugs
-- ---------------------------------------------------------------------------
create or replace function public.unique_slug(p_table text, p_base text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base text := coalesce(nullif(public.slugify(p_base), ''), 'item');
  v_slug text := v_base;
  v_n integer := 1;
  v_exists boolean;
begin
  loop
    execute format('select exists (select 1 from public.%I where slug = $1)', p_table) into v_exists using v_slug;
    exit when not v_exists;
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  return v_slug;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reporting (staff only; security definer with explicit role check)
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  with o as (
    select * from public.orders where created_at >= p_from and created_at < p_to
  ), paid as (
    select * from o where payment_status in ('paid', 'partially_refunded', 'refunded')
  )
  select jsonb_build_object(
    'revenue_paise', coalesce((select sum(total_paise - refunded_paise) from paid), 0),
    'paid_orders', (select count(*) from paid),
    'orders', (select count(*) from o where status not in ('pending_payment', 'expired', 'payment_failed')),
    'avg_order_value_paise', coalesce((select round(avg(total_paise))::bigint from paid), 0),
    'pending_orders', (select count(*) from public.orders where status in ('confirmed', 'processing', 'packed')),
    'in_transit_orders', (select count(*) from public.orders where status in ('shipped', 'out_for_delivery')),
    'completed_orders', (select count(*) from o where status = 'delivered'),
    'cancelled_orders', (select count(*) from o where status in ('cancelled', 'returned')),
    'awaiting_payment', (select count(*) from public.orders where status = 'pending_payment'),
    'needs_attention', (select count(*) from public.orders where needs_attention),
    'customers_total', (select count(*) from public.profiles),
    'customers_new', (select count(*) from public.profiles where created_at >= p_from and created_at < p_to),
    'artworks_total', (select count(*) from public.artworks where status <> 'archived'),
    'artworks_published', (select count(*) from public.artworks where status = 'published'),
    'reviews_pending', (select count(*) from public.reviews where status = 'pending'),
    'advisory_open', (select count(*) from public.advisory_requests where status in ('new', 'assigned', 'in_progress')),
    'low_stock', (select count(*) from public.artworks where status = 'published' and stock_quantity <= low_stock_threshold and edition_type <> 'original'),
    'sold_out', (select count(*) from public.artworks where status = 'published' and stock_quantity = 0)
  ) into v;
  return v;
end;
$$;

create or replace function public.admin_sales_series(p_from timestamptz, p_to timestamptz, p_grain text default 'day')
returns table (bucket date, revenue_paise bigint, orders bigint, new_customers bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_grain not in ('day', 'week', 'month') then
    raise exception 'INVALID_GRAIN';
  end if;

  return query
  with buckets as (
    select generate_series(date_trunc(p_grain, p_from), date_trunc(p_grain, p_to - interval '1 second'),
                           ('1 ' || p_grain)::interval)::date as bucket
  ),
  o as (
    select date_trunc(p_grain, created_at)::date as bucket,
           sum(case when payment_status in ('paid', 'partially_refunded', 'refunded') then total_paise - refunded_paise else 0 end)::bigint as revenue,
           count(*) filter (where status not in ('pending_payment', 'expired', 'payment_failed')) as orders
      from public.orders
     where created_at >= p_from and created_at < p_to
     group by 1
  ),
  c as (
    select date_trunc(p_grain, created_at)::date as bucket, count(*) as n
      from public.profiles where created_at >= p_from and created_at < p_to group by 1
  )
  select b.bucket, coalesce(o.revenue, 0)::bigint, coalesce(o.orders, 0)::bigint, coalesce(c.n, 0)::bigint
    from buckets b
    left join o on o.bucket = b.bucket
    left join c on c.bucket = b.bucket
   order by b.bucket;
end;
$$;

create or replace function public.admin_top_artworks(p_from timestamptz, p_to timestamptz, p_limit integer default 10)
returns table (artwork_id uuid, title text, units bigint, revenue_paise bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select oi.artwork_id, max(oi.title), sum(oi.quantity)::bigint,
         sum(oi.line_subtotal_paise - oi.discount_paise)::bigint
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
   where o.created_at >= p_from and o.created_at < p_to
     and o.payment_status in ('paid', 'partially_refunded')
   group by oi.artwork_id
   order by 5 desc
   limit p_limit;
end;
$$;

create or replace function public.admin_category_sales(p_from timestamptz, p_to timestamptz)
returns table (category_name text, units bigint, revenue_paise bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select coalesce(c.name, 'Uncategorised'), sum(oi.quantity)::bigint, sum(oi.line_subtotal_paise - oi.discount_paise)::bigint
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    left join public.artworks a on a.id = oi.artwork_id
    left join public.categories c on c.id = a.category_id
   where o.created_at >= p_from and o.created_at < p_to
     and o.payment_status in ('paid', 'partially_refunded')
   group by 1
   order by 3 desc;
end;
$$;

create or replace function public.admin_report_kpis(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  with paid as (
    select * from public.orders
     where created_at >= p_from and created_at < p_to and payment_status in ('paid', 'partially_refunded', 'refunded')
  ), buyers as (
    select coalesce(user_id::text, email::text) as buyer, count(*) as n from paid group by 1
  ), sessions as (
    select count(distinct session_id) filter (where event = 'product_view') as viewers,
           count(distinct session_id) filter (where event = 'add_to_cart') as carters,
           count(distinct session_id) filter (where event = 'begin_checkout') as checkouts,
           count(distinct session_id) filter (where event = 'purchase') as purchasers,
           count(distinct session_id) as sessions
      from public.analytics_events where created_at >= p_from and created_at < p_to
  )
  select jsonb_build_object(
    'gross_sales_paise', coalesce((select sum(total_paise) from paid), 0),
    'net_revenue_paise', coalesce((select sum(total_paise - refunded_paise) from paid), 0),
    'discounts_paise', coalesce((select sum(discount_paise) from paid), 0),
    'tax_paise', coalesce((select sum(tax_paise) from paid), 0),
    'shipping_paise', coalesce((select sum(shipping_paise) from paid), 0),
    'orders', (select count(*) from paid),
    'avg_order_value_paise', coalesce((select round(avg(total_paise))::bigint from paid), 0),
    'buyers', (select count(*) from buyers),
    'repeat_buyers', (select count(*) from buyers where n > 1),
    'repeat_purchase_rate', coalesce((select round(100.0 * count(*) filter (where n > 1) / nullif(count(*), 0), 1) from buyers), 0),
    'coupon_orders', (select count(*) from paid where coupon_id is not null),
    'coupon_discount_paise', coalesce((select sum(discount_paise) from paid where coupon_id is not null), 0),
    'refund_count', (select count(*) from public.refunds where created_at >= p_from and created_at < p_to and status = 'processed'),
    'refunded_paise', coalesce((select sum(amount_paise) from public.refunds where created_at >= p_from and created_at < p_to and status = 'processed'), 0),
    'refund_rate', coalesce((select round(100.0 * count(*) filter (where refunded_paise > 0) / nullif(count(*), 0), 1) from paid), 0),
    'sessions', (select sessions from sessions),
    'funnel', (select jsonb_build_object('viewers', viewers, 'carters', carters, 'checkouts', checkouts, 'purchasers', purchasers) from sessions),
    'conversion_rate', coalesce((select round(100.0 * purchasers / nullif(sessions, 0), 2) from sessions), 0),
    'coupon_breakdown', coalesce((
      select jsonb_agg(x) from (
        select coupon_code as code, count(*) as orders, sum(discount_paise) as discount_paise
          from paid where coupon_id is not null group by coupon_code order by 2 desc limit 10
      ) x), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.record_search(text, integer) from public, anon, authenticated;
revoke execute on function public.increment_artwork_view(uuid) from public, anon, authenticated;
revoke execute on function public.release_order_reservation(uuid, public.order_status, text, uuid) from public, anon, authenticated;
revoke execute on function public.place_order(jsonb) from public, anon, authenticated;
revoke execute on function public.confirm_order_payment(uuid, public.payment_method, text, text, bigint, text, jsonb) from public, anon, authenticated;
revoke execute on function public.record_payment_failure(uuid, text, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.expire_pending_orders() from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid, text, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.update_order_status(uuid, public.order_status, text, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.apply_refund(uuid, text) from public, anon, authenticated;
revoke execute on function public.unique_slug(text, text) from public, anon, authenticated;

grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.record_search(text, integer) to service_role;
grant execute on function public.increment_artwork_view(uuid) to service_role;
grant execute on function public.release_order_reservation(uuid, public.order_status, text, uuid) to service_role;
grant execute on function public.place_order(jsonb) to service_role;
grant execute on function public.confirm_order_payment(uuid, public.payment_method, text, text, bigint, text, jsonb) to service_role;
grant execute on function public.record_payment_failure(uuid, text, text, text, text, jsonb) to service_role;
grant execute on function public.expire_pending_orders() to service_role;
grant execute on function public.cancel_order(uuid, text, uuid, boolean) to service_role;
grant execute on function public.update_order_status(uuid, public.order_status, text, uuid, boolean) to service_role;
grant execute on function public.apply_refund(uuid, text) to service_role;
grant execute on function public.unique_slug(text, text) to service_role;

grant execute on function public.search_artworks to anon, authenticated, service_role;
grant execute on function public.search_suggestions(text, integer) to anon, authenticated, service_role;
grant execute on function public.admin_overview(timestamptz, timestamptz) to authenticated, service_role;
grant execute on function public.admin_sales_series(timestamptz, timestamptz, text) to authenticated, service_role;
grant execute on function public.admin_top_artworks(timestamptz, timestamptz, integer) to authenticated, service_role;
grant execute on function public.admin_category_sales(timestamptz, timestamptz) to authenticated, service_role;
grant execute on function public.admin_report_kpis(timestamptz, timestamptz) to authenticated, service_role;
