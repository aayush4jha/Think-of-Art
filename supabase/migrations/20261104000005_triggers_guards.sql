-- =============================================================================
-- Triggers: profile bootstrap, privilege guards, denormalised counters,
-- search documents, wishlist alerts and order notifications.
-- =============================================================================

-- True when the current request is trusted server code (service role) or a
-- direct database session (migrations/seeds), rather than an end user.
create or replace function public.is_trusted_context()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.role()), '') = 'service_role'
      or (select auth.uid()) is null and current_user in ('postgres', 'supabase_admin');
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Guards: stop end users from changing privileged columns even where RLS
-- lets them update the row.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profiles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Nested trigger writes (counters, search docs) are our own logic, not user input
  if pg_trigger_depth() > 1 or public.is_trusted_context() or public.is_staff() then
    return new;
  end if;
  if new.id <> old.id
     or new.email is distinct from old.email
     or new.is_blocked <> old.is_blocked
     or new.blocked_reason is distinct from old.blocked_reason then
    raise exception 'FORBIDDEN: these profile fields can only be changed by staff' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profiles();

-- Reviews: users write the content; verification and moderation are derived.
create or replace function public.guard_reviews()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_days integer;
  v_auto_approve boolean;
  v_order_item uuid;
begin
  -- Nested trigger writes (counters, search docs) are our own logic, not user input
  if pg_trigger_depth() > 1 or public.is_trusted_context() or public.is_staff() then
    return new;
  end if;

  select coalesce((value ->> 'edit_window_days')::int, 30), coalesce((value ->> 'auto_approve')::boolean, false)
    into v_window_days, v_auto_approve
    from public.platform_settings where key = 'reviews';
  v_window_days := coalesce(v_window_days, 30);
  v_auto_approve := coalesce(v_auto_approve, false);

  if tg_op = 'UPDATE' then
    if new.user_id <> old.user_id or new.artwork_id <> old.artwork_id then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
    if old.created_at < now() - make_interval(days => v_window_days) then
      raise exception 'REVIEW_EDIT_WINDOW_CLOSED: reviews can only be edited within % days', v_window_days using errcode = '42501';
    end if;
  end if;

  -- Verified purchase = the reviewer has a paid or delivered order containing this artwork
  select oi.id into v_order_item
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
   where o.user_id = new.user_id
     and oi.artwork_id = new.artwork_id
     and (o.payment_status in ('paid', 'partially_refunded') or o.status = 'delivered')
   order by o.created_at desc
   limit 1;

  new.order_item_id := v_order_item;
  new.is_verified_purchase := v_order_item is not null;
  new.status := case when v_auto_approve then 'approved'::public.review_status else 'pending'::public.review_status end;
  new.moderation_note := null;
  new.moderated_by := null;
  new.moderated_at := null;
  return new;
end;
$$;
create trigger reviews_guard before insert or update on public.reviews
  for each row execute function public.guard_reviews();

-- ---------------------------------------------------------------------------
-- Denormalised counters
-- ---------------------------------------------------------------------------
create or replace function public.refresh_artwork_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_artwork uuid := coalesce(new.artwork_id, old.artwork_id);
begin
  update public.artworks a
     set avg_rating = coalesce(s.avg_rating, 0),
         review_count = coalesce(s.review_count, 0)
    from (
      select round(avg(rating)::numeric, 2) as avg_rating, count(*)::int as review_count
        from public.reviews where artwork_id = v_artwork and status = 'approved'
    ) s
   where a.id = v_artwork;
  return null;
end;
$$;
create trigger reviews_refresh_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_artwork_rating();

create or replace function public.refresh_wishlist_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_artwork uuid := coalesce(new.artwork_id, old.artwork_id);
begin
  update public.artworks
     set wishlist_count = (select count(*) from public.wishlist_items where artwork_id = v_artwork)
   where id = v_artwork;
  return null;
end;
$$;
create trigger wishlist_items_count after insert or delete on public.wishlist_items
  for each row execute function public.refresh_wishlist_count();

-- ---------------------------------------------------------------------------
-- Search document & attribute denormalisation
-- ---------------------------------------------------------------------------
create or replace function public.build_artwork_search_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_subcategory text;
  v_terms text;
begin
  select name into v_category from public.categories where id = new.category_id;
  select name into v_subcategory from public.subcategories where id = new.subcategory_id;
  select string_agg(t.name, ' ') into v_terms
    from public.taxonomy_terms t where t.id = any (new.attribute_term_ids);

  new.search_document :=
       setweight(to_tsvector('english', extensions.unaccent(coalesce(new.title, ''))), 'A')
    || setweight(to_tsvector('english', extensions.unaccent(coalesce(v_category, '') || ' ' || coalesce(v_subcategory, ''))), 'B')
    || setweight(to_tsvector('english', extensions.unaccent(coalesce(v_terms, ''))), 'B')
    || setweight(to_tsvector('english', extensions.unaccent(coalesce(new.material, ''))), 'C')
    || setweight(to_tsvector('english', extensions.unaccent(coalesce(new.description, ''))), 'D');
  return new;
end;
$$;
create trigger artworks_search_document
  before insert or update of title, description, material, category_id, subcategory_id, attribute_term_ids
  on public.artworks
  for each row execute function public.build_artwork_search_document();

create or replace function public.sync_artwork_term_ids()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_artwork uuid := coalesce(new.artwork_id, old.artwork_id);
begin
  update public.artworks
     set attribute_term_ids = coalesce(
       (select array_agg(term_id order by term_id) from public.artwork_attributes where artwork_id = v_artwork),
       '{}')
   where id = v_artwork;
  return null;
end;
$$;
create trigger artwork_attributes_sync after insert or delete on public.artwork_attributes
  for each row execute function public.sync_artwork_term_ids();

-- Renaming a category/term must refresh dependent search documents
create or replace function public.touch_artworks_search()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'categories' then
    update public.artworks set attribute_term_ids = attribute_term_ids where category_id = new.id;
  elsif tg_table_name = 'subcategories' then
    update public.artworks set attribute_term_ids = attribute_term_ids where subcategory_id = new.id;
  elsif tg_table_name = 'taxonomy_terms' then
    update public.artworks set attribute_term_ids = attribute_term_ids where new.id = any (attribute_term_ids);
  end if;
  return null;
end;
$$;
create trigger categories_touch_search after update of name on public.categories
  for each row when (old.name is distinct from new.name) execute function public.touch_artworks_search();
create trigger subcategories_touch_search after update of name on public.subcategories
  for each row when (old.name is distinct from new.name) execute function public.touch_artworks_search();
create trigger taxonomy_terms_touch_search after update of name on public.taxonomy_terms
  for each row when (old.name is distinct from new.name) execute function public.touch_artworks_search();

-- ---------------------------------------------------------------------------
-- Wishlist alerts: price drop & back in stock -> in-app notifications
-- ---------------------------------------------------------------------------
create or replace function public.notify_wishlist_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_price bigint := coalesce(old.sale_price_paise, old.price_paise);
  v_new_price bigint := coalesce(new.sale_price_paise, new.price_paise);
begin
  if new.status <> 'published' then
    return null;
  end if;

  if v_new_price < v_old_price then
    insert into public.notifications (user_id, type, title, body, link)
    select w.user_id, 'price_drop',
           'Price drop: ' || new.title,
           'An artwork on your wishlist is now ₹' || to_char(v_new_price / 100.0, 'FM99,99,99,990'),
           '/artwork/' || new.slug
      from public.wishlist_items wi
      join public.wishlists w on w.id = wi.wishlist_id
      join public.profiles p on p.id = w.user_id
     where wi.artwork_id = new.id and wi.notify_on_change and p.notify_price_drops;
  end if;

  if old.stock_quantity = 0 and new.stock_quantity > 0 then
    insert into public.notifications (user_id, type, title, body, link)
    select w.user_id, 'back_in_stock',
           'Available again: ' || new.title,
           'An artwork on your wishlist is available to purchase.',
           '/artwork/' || new.slug
      from public.wishlist_items wi
      join public.wishlists w on w.id = wi.wishlist_id
     where wi.artwork_id = new.id and wi.notify_on_change;
  end if;
  return null;
end;
$$;
create trigger artworks_wishlist_alerts
  after update of price_paise, sale_price_paise, stock_quantity on public.artworks
  for each row execute function public.notify_wishlist_changes();

-- ---------------------------------------------------------------------------
-- Order status history -> customer in-app notification
-- ---------------------------------------------------------------------------
create or replace function public.notify_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_label text;
begin
  if not new.is_customer_visible then
    return null;
  end if;
  select id, user_id, order_number into v_order from public.orders where id = new.order_id;
  if v_order.user_id is null then
    return null;
  end if;
  v_label := case new.status
    when 'pending_payment' then 'Order placed'
    when 'confirmed' then 'Order confirmed'
    when 'processing' then 'Order is being prepared'
    when 'packed' then 'Artwork packed'
    when 'shipped' then 'Order shipped'
    when 'out_for_delivery' then 'Out for delivery'
    when 'delivered' then 'Delivered'
    when 'cancelled' then 'Order cancelled'
    when 'returned' then 'Order returned'
    when 'payment_failed' then 'Payment failed'
    when 'expired' then 'Order expired'
  end;
  insert into public.notifications (user_id, type, title, body, link)
  values (v_order.user_id, 'order_status', v_label || ' · ' || v_order.order_number, new.note, '/account/orders/' || v_order.id);
  return null;
end;
$$;
create trigger order_status_history_notify after insert on public.order_status_history
  for each row execute function public.notify_order_status();
